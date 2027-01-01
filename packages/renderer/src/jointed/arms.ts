// What the arms of a jointed character do on top of its clip: reaching for a
// prop, carrying it, waving, pointing and the gestures. Each layer of an arm goes over the pose of the
// clip, so an arm can do something else than the body.
import type {
  ArmLayer,
  Hand,
  HoldPose,
  JointedRig,
  Matrix,
  Pt,
} from '@toonhouse/model';

import type { DrawNode } from '../draw.ts';
import {
  add,
  clamp,
  deg,
  lerp,
  multiply,
  rotate,
  rotation,
  scaling,
  smoothstep,
  sub,
  translation,
} from '../math.ts';
import { Bend } from './bend.ts';
import { type Body, limbAngles, scaleOf } from './body.ts';
import { type Arm, type BodyPose, waving } from './motions.ts';
import { highestHip } from './walk.ts';

/** A prop in a hand, ready to draw. The lengths are in rig pixels. */
export interface HeldProp {
  /** The id of the actor that is the prop. */
  actor: string;
  /** The prop in its own pixels, with its ground point at the origin. */
  node: DrawNode;
  /** Where the hand holds it, in the pixels of `node`. */
  grip: Pt;
  /** The turn from how the prop stands to how it is carried, in radians. */
  turn: number;
  /** Rig pixels for each pixel of `node`. */
  scale: number;
  /** Whether it hangs straight down from the hand and swings. */
  hangs: boolean;
  coversHand: boolean;
  /**
   * Where the grip is while the prop stands or lies somewhere else. It pulls
   * the prop out of the hand as far as `weight` says, so that the prop doesn't
   * jump when the hand can't get all the way to it.
   */
  loose?: { at: Pt; scale: number; weight: number };
}

/** The layers of both arms. */
export type ArmLayers = Partial<Record<Hand, ArmLayer[]>>;

/** The height of the shoulders of a character that stands. */
export function shoulderHeight(rig: JointedRig, body: Body): number {
  const { pivot } = rig.parts.torso;
  const up = (pivot.y - rig.torso.shoulderNear.y) * scaleOf(rig, 'torso').y;
  return body.leg + body.ankle - rig.hips.waist.y + up;
}

/** The part that holds a prop. A rig without a fist uses the relaxed hand. */
export const holdingHand = (rig: JointedRig) =>
  rig.parts.handHold ? 'handHold' : 'hand';

/** The part that points. A rig without a pointing hand uses the relaxed one. */
export const pointingHand = (rig: JointedRig) =>
  rig.parts.handPoint ? 'handPoint' : 'hand';

/** From the wrist to the end of a hand piece. */
function handLength(
  rig: JointedRig,
  id: 'hand' | 'handHold' | 'handPoint',
): number {
  const { pivot, width, height } = rig.parts[id]!;
  const scale = scaleOf(rig, id);
  const turn = deg(rig.hands[id]?.angle ?? 0);
  // The turn makes the hand hang straight down, so the end is its lowest point.
  return Math.max(
    ...[0, width].flatMap((x) =>
      [0, height].map(
        (y) =>
          rotate(
            { x: (x - pivot.x) * scale.x, y: (y - pivot.y) * scale.y },
            turn,
          ).y,
      ),
    ),
  );
}

/** From the wrist to the middle of the fist, and the axis of a handle in it. */
function fist(rig: JointedRig): { at: Pt; axis: number } {
  const id = holdingHand(rig);
  const part = rig.parts[id]!;
  const hand = rig.hands[id];
  const scale = scaleOf(rig, id);
  const grip = hand?.grip?.at ?? {
    x: part.pivot.x,
    y: lerp(part.pivot.y, part.height, 0.5),
  };
  const turn = deg(hand?.angle ?? 0);
  const d = sub(grip, part.pivot);
  return {
    at: rotate({ x: d.x * scale.x, y: d.y * scale.y }, turn),
    axis: turn + deg(hand?.grip?.angle ?? 90),
  };
}

/** Where the middle of the fist is, for an arm with its wrist at `wrist`. */
export const fistAt = (rig: JointedRig, wrist: Pt, hand: number): Pt =>
  add(wrist, rotate(fist(rig).at, hand));

/**
 * The angles that bring the wrist to `target`, which is relative to the
 * shoulder. The soft elbow cuts the corner, so a few corrections remove the
 * error, as in the legs.
 */
export function reachAngles(
  rig: JointedRig,
  body: Body,
  target: Pt,
): [number, number] {
  const length = body.upperArm + body.forearm;
  const far = Math.hypot(target.x, target.y);
  // Past the end of the arm, the corrections would only turn it away.
  if (far > 0.985 * length)
    return limbAngles(target, body.upperArm, body.forearm, -1);
  let goal = target;
  let angles: [number, number] = [0, 0];
  for (let i = 0; i < 4; i++) {
    angles = limbAngles(goal, body.upperArm, body.forearm, -1);
    const bend = new Bend(
      angles[0],
      [{ at: body.upperArm, angle: angles[1], soft: rig.arm.bend / 2 }],
      0,
      length,
    );
    goal = add(goal, sub(target, bend.at(0, length)));
  }
  return angles;
}

/** The turn of the hand that reaches for a point at a height. */
const reachingHand = (y: number, shoulder: number) =>
  lerp(deg(-12), deg(-88), smoothstep(0.1, 0.8, -y / shoulder));

/** Where the wrist goes, so that the fist closes around the point. */
function wristFor(rig: JointedRig, at: Pt, shoulder: number): Pt {
  return sub(at, rotate(fist(rig).at, reachingHand(at.y, shoulder)));
}

/** How far the body can bend down for an arm, at `d` from 0 to 1. */
function lowered(body: Body, pose: BodyPose, d: number): BodyPose {
  const lean = smoothstep(0, 0.6, d);
  // The hips go down as far as in a crouch. A character that sits only leans.
  const low = 0.24 * body.leg + body.ankle;
  const high = body.leg + body.ankle;
  const room = clamp((-pose.hip.y - low) / (high - low), 0, 1);
  const down = smoothstep(0.3, 1, d) * room;
  const x = pose.hip.x - 0.34 * body.leg * down;
  const wanted = lerp(-pose.hip.y, Math.min(-pose.hip.y, low), down);
  const feet = [pose.footNear.ankle, pose.footFar.ankle];
  return {
    ...pose,
    hip: { x, y: -Math.min(wanted, highestHip(body, x, feet)) },
    pelvis: pose.pelvis + deg(26) * lean,
    spine: Math.min(pose.spine + deg(82) * lean, Math.max(pose.spine, deg(88))),
    head: pose.head + deg(20) * lean,
  };
}

const SHOULDERS = { near: 'shoulderNear', far: 'shoulderFar' } as const;
/** How many depths of a bend the search for the right one tries. */
const DEPTHS = 12;

/** How far the wrist is from what the arm can reach, for the pose. */
function missing(rig: JointedRig, body: Body, pose: BodyPose, hand: Hand) {
  const scale = scaleOf(rig, 'torso');
  const d = sub(rig.torso[SHOULDERS[hand]], rig.parts.torso.pivot);
  const waist = add(pose.hip, rotate(rig.hips.waist, pose.pelvis));
  const shoulder = add(
    waist,
    rotate({ x: d.x * scale.x, y: d.y * scale.y }, pose.spine),
  );
  const reach = 0.95 * (body.upperArm + body.forearm);
  return (wrist: Pt) =>
    Math.hypot(wrist.x - shoulder.x, wrist.y - shoulder.y) - reach;
}

/**
 * The pose with the body bent as far as the reaching arms need: not at all for
 * a prop on a table, and down to a crouch for one on the ground.
 */
export function bentToReach(
  rig: JointedRig,
  body: Body,
  pose: BodyPose,
  arms: ArmLayers | undefined,
): BodyPose {
  let out = pose;
  const high = shoulderHeight(rig, body);
  for (const hand of ['near', 'far'] as const) {
    for (const layer of arms?.[hand] ?? []) {
      if (layer.type !== 'reach' || layer.weight <= 0) continue;
      const wrist = wristFor(rig, layer.at, high);
      let best = 0;
      let least = Infinity;
      let before = Infinity;
      for (let i = 0; i <= DEPTHS; i++) {
        const d = i / DEPTHS;
        const over = missing(rig, body, lowered(body, pose, d), hand)(wrist);
        if (over <= 0) {
          // Between two depths, so that the bend changes smoothly.
          best = i === 0 ? 0 : d - over / (over - before) / DEPTHS;
          break;
        }
        if (over < least - 1e-6) {
          least = over;
          best = d;
        }
        before = over;
      }
      const bent = lowered(body, out, clamp(best, 0, 1));
      const w = layer.weight;
      out = {
        ...out,
        hip: {
          x: lerp(out.hip.x, bent.hip.x, w),
          y: lerp(out.hip.y, bent.hip.y, w),
        },
        pelvis: lerp(out.pelvis, bent.pelvis, w),
        spine: lerp(out.spine, bent.spine, w),
        head: lerp(out.head, bent.head, w),
      };
    }
  }
  return out;
}

/** How the arm carries a prop: the angles that it has without the clip. */
const CARRY = {
  up: { upper: deg(3), fore: deg(-92) },
  front: { upper: deg(-6), fore: deg(-86) },
  hang: { upper: deg(-14), fore: deg(-56) },
  staff: { upper: deg(-20), fore: deg(-80) },
};
/** The far arm reaches further, or the body would hide its prop. */
const FAR_CARRY = deg(-9);
/** How far a staff stands from the mouth, in rig pixels: a nose and half of it. */
const FACE_ROOM = 62;
/** How much of the swing of the arm stays when it carries something. */
const SWING = 0.22;

/** The arm with its hand up, a little in front of the face. */
const RAISED = { upper: deg(-165), fore: deg(-176), hand: deg(-178) };

const RAISED_LOW = { upper: deg(-98), fore: deg(-130) };

/** The same direction as a turn of at most half a circle either way. */
const halfTurn = (angle: number) =>
  angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));

/** The turn of the hand that lines its fist up with the handle of a prop. */
function alignedHand(axis: number, handle: number, fore: number): number {
  // The handle has no direction in the hand, so half a turn is the same.
  const turn = handle - axis - fore;
  const off = turn - Math.PI * Math.round(turn / Math.PI);
  return fore + clamp(off, deg(-38), deg(38));
}

/**
 * An arm after its layers. `ground` is the height of the ground under it.
 * `turned` is how far the layers after the carrying turned the hand, which
 * turns a prop in the hand too. `slip` is how far the hand is below the grip.
 * `face` is where the head is, for what must not cover it.
 */
export function layeredArm(
  rig: JointedRig,
  body: Body,
  pose: BodyPose,
  base: Arm,
  shoulder: Pt,
  ground: number,
  hand: Hand,
  layers: readonly ArmLayer[],
  face: { mouth: Pt; neck: Pt },
): Arm & { turned: number; slip: number } {
  let arm: Arm = base;
  if (base.reach) {
    const { at, weight } = base.reach;
    const target = sub({ x: at.x, y: at.y + ground }, shoulder);
    const [upper, fore] = reachAngles(rig, body, target);
    arm = {
      ...base,
      upper: lerp(base.upper, upper, weight),
      fore: lerp(base.fore, fore, weight),
    };
    delete arm.reach;
  }
  const clip = arm;
  let turned = 0;
  let slip = 0;
  let handle: number | null = null;
  let carried: HoldPose | null = null;
  // How much the hand reaches for a prop, and how much it has one.
  let reaching = 0;
  let carrying = 0;
  const mixed = (upper: number, fore: number, hand: number, w: number) => {
    arm = {
      fist: (arm.fist ?? 0) * (1 - w),
      upper: lerp(arm.upper, upper, w),
      fore: lerp(arm.fore, fore, w),
      hand: lerp(arm.hand, hand, w),
      open: arm.open * (1 - w),
      point: (arm.point ?? 0) * (1 - w),
    };
  };
  const towards = (wrist: Pt) => reachAngles(rig, body, sub(wrist, shoulder));
  const { at: middle, axis } = fist(rig);
  const high = shoulderHeight(rig, body);
  for (const layer of layers) {
    if (layer.type === 'wave') {
      const next = waving(arm, layer.t, 0, layer.length - 0.2);
      if (handle === null) {
        arm = next;
        continue;
      }
      // A prop swings less than an open hand, or it would hit the face.
      turned += 0.3 * (next.hand - arm.hand);
      arm = { ...next, hand: alignedHand(axis, handle + turned, next.fore) };
      continue;
    }
    if (layer.weight <= 0) continue;
    if (layer.type === 'point') {
      const w = layer.weight * (1 - reaching);
      const d = sub(layer.at, shoulder);
      const far = Math.max(Math.hypot(d.x, d.y), 1);
      const length = body.upperArm + body.forearm;
      const finger = handLength(rig, pointingHand(rig));
      // The arm bends if the finger would go past the target.
      const reach = clamp(far - finger, 0.4 * length, 0.98 * length);
      const wrist = { x: (d.x / far) * reach, y: (d.y / far) * reach };
      const [upper, fore] = reachAngles(rig, body, wrist);
      const straight = fore + halfTurn(Math.atan2(-d.x, d.y) - fore);
      if (handle === null) {
        mixed(upper, fore, straight, w);
        arm.point = w;
        continue;
      }
      // A long thing, such as a sword, points too.
      if (carried === 'up') turned += w * halfTurn(straight + Math.PI - handle);
      mixed(upper, fore, alignedHand(axis, handle + turned, fore), w);
      slip *= 1 - w;
      continue;
    }
    if (layer.type === 'gesture') {
      if (layer.gesture === 'raise') {
        const w = layer.weight * (1 - reaching);
        // When the head goes back, the arm does too, or it would cover the face.
        const back = Math.min(0, pose.spine, pose.head);
        // What goes far below the hand has to be in front of the face.
        const low = carried === 'hang' || carried === 'staff';
        const upper = (low ? RAISED_LOW : RAISED).upper + back;
        const fore = (low ? RAISED_LOW : RAISED).fore + back;
        if (handle === null) {
          mixed(upper, fore, RAISED.hand + back, w);
          arm.open = w;
        } else mixed(upper, fore, alignedHand(axis, handle, fore), w);
        slip *= 1 - w;
        continue;
      }
      const w = layer.weight * (1 - Math.min(1, reaching + carrying));
      if (w <= 0) continue;
      if (layer.gesture === 'hip') {
        const waist = rotate(
          { x: -0.2 * body.upperArm, y: -0.42 * body.upperArm },
          pose.pelvis,
        );
        const [upper, fore] = towards(add(pose.hip, waist));
        mixed(upper, fore, pose.pelvis + deg(-50), w);
        continue;
      }
      // The fist holds the chin from below, so that the mouth shows.
      const { mouth, neck } = face;
      const chin = {
        x: lerp(mouth.x, neck.x, 0.2),
        y: lerp(mouth.y, neck.y, 0.4),
      };
      // The fist stands below the chin, which keeps the elbow in front of the
      // body. A cape would cut through the forearm of an elbow behind it.
      const up = deg(-195);
      const length = handLength(rig, holdingHand(rig));
      const [upper, fore] = towards(
        sub(chin, rotate({ x: middle.x, y: length }, up)),
      );
      mixed(upper, fore, up, w);
      arm.fist = w;
      continue;
    }
    if (layer.type === 'reach') {
      reaching = Math.max(reaching, layer.weight);
      const at = { x: layer.at.x, y: layer.at.y };
      const [upper, fore] = towards(wristFor(rig, at, high));
      mixed(upper, fore, reachingHand(at.y, high), layer.weight);
      continue;
    }
    carrying = Math.max(carrying, layer.weight);
    // The arm keeps a part of its swing, so that it isn't stiff in a walk.
    const swing = SWING * (clip.swing ?? 1) * (clip.upper - deg(4));
    const more = hand === 'far' ? FAR_CARRY : 0;
    let upper = CARRY[layer.pose].upper + swing + more;
    let fore = CARRY[layer.pose].fore + swing + more;
    if (layer.pose === 'staff') {
      // The staff stands on the ground. Each step lifts it a little, and a jump
      // takes it along.
      const y =
        ground - layer.below - 0.02 * body.leg * pose.trail - (pose.air ?? 0);
      // A low grip has to be nearer, or the arm would lift the staff.
      const arm = 0.96 * (body.upperArm + body.forearm);
      const other = (d: number) => Math.sqrt(Math.max(0, arm ** 2 - d ** 2));
      const room = Math.max(other(y - shoulder.y), 0.3 * body.leg);
      // A staff in the near hand stands in front of the face.
      const clear = hand === 'near' ? face.mouth.x + FACE_ROOM - shoulder.x : 0;
      const ahead = Math.max(0.38 * body.leg, Math.min(clear, 0.85 * arm));
      const x = Math.min(ahead - 1.2 * swing * body.leg, room);
      // In a crouch, the hand slides down the staff.
      const lower = Math.max(0, shoulder.y - Math.min(other(x), 0.3 * arm) - y);
      slip = lower * layer.weight;
      const grip = { x: shoulder.x + x, y: y + lower };
      // The turn of the hand moves the wrist, and that turns the hand.
      for (let i = 0; i < 4; i++) {
        const turn = alignedHand(axis, layer.handle, fore);
        [upper, fore] = towards(sub(grip, rotate(middle, turn)));
      }
    } else {
      // A long thing must not go through the ground, such as in a crouch.
      const wrist = add(shoulder, elbowed(body, upper, fore));
      const lowest = ground - layer.below - 0.03 * body.leg - middle.y;
      if (wrist.y > lowest) [upper, fore] = towards({ x: wrist.x, y: lowest });
    }
    const turn =
      layer.pose === 'hang'
        ? fore + deg(8)
        : alignedHand(axis, layer.handle, fore);
    mixed(upper, fore, turn, layer.weight);
    handle = layer.handle;
    carried = layer.pose;
  }
  return { ...arm, turned, slip };
}

/** The wrist from the shoulder, for an arm of two straight bones. */
const elbowed = (body: Body, upper: number, fore: number): Pt =>
  add(
    rotate({ x: 0, y: body.upperArm }, upper),
    rotate({ x: 0, y: body.forearm }, fore),
  );

/** Where a prop in a hand goes, from its own pixels to rig pixels. */
export function heldMatrix(
  rig: JointedRig,
  held: HeldProp,
  arm: { wrist: Pt; hand: number; turned: number; slip: number },
  sway: number,
): Matrix {
  const pull = held.loose?.weight ?? 0;
  const closed = fistAt(rig, arm.wrist, arm.hand);
  const fist = { x: closed.x, y: closed.y - arm.slip };
  const to = held.loose?.at ?? fist;
  const at = { x: lerp(fist.x, to.x, pull), y: lerp(fist.y, to.y, pull) };
  const swing = held.hangs ? deg(4) * sway * (1 - pull) : arm.turned;
  const scale = lerp(held.scale, held.loose?.scale ?? held.scale, pull);
  return multiply(
    translation(at.x, at.y),
    multiply(
      rotation(held.turn + swing),
      multiply(scaling(scale), translation(-held.grip.x, -held.grip.y)),
    ),
  );
}
