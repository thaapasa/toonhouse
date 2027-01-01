// The proportions of a jointed character in rig pixels, which the motions need
// to place the feet and the hands.
import type { JointedPartId, JointedRig, Pt } from '@toonhouse/model';

import { rotate, sub } from '../math.ts';

export interface Body {
  thigh: number;
  shin: number;
  /** The thigh and the shin together. */
  leg: number;
  upperArm: number;
  forearm: number;
  /** From the wrist to the tips of the fingers. */
  hand: number;
  /** The height of the ankle when the sole is on the ground. */
  ankle: number;
  /** The points that the sole rolls on, against the ankle. */
  heel: Pt;
  ball: Pt;
  /** The lowest point of the tip when the heel is up, if the rig has it. */
  toe?: Pt;
  /** Half the width of the knee, 0 for a rig without a leg part. */
  knee: number;
  /** Whether a long robe covers the knees. */
  robe: boolean;
  /** How far the front of the belly is from the waist. */
  belly: number;
  /** The near shoulder from the waist, for an upper body that stands straight. */
  nearShoulder: Pt;
}

/** The size of a part along x and y, in rig pixels for each part pixel. */
export function scaleOf(rig: JointedRig, id: JointedPartId): Pt {
  const s = rig.scales[id] ?? 1;
  return typeof s === 'number' ? { x: s, y: s } : s;
}

/** The legs of a rig without a leg part are in rig pixels. */
export const legScale = (rig: JointedRig): Pt =>
  rig.parts.leg ? scaleOf(rig, 'leg') : { x: 1, y: 1 };

export const legTop = (rig: JointedRig): Pt =>
  rig.parts.leg?.pivot ?? { x: 0, y: 0 };

export function bodyOf(rig: JointedRig): Body {
  const leg = legScale(rig).y;
  const arm = scaleOf(rig, 'arm').y;
  const foot = scaleOf(rig, 'foot');
  const sole = (p: Pt): Pt => {
    const d = sub(p, rig.parts.foot.pivot);
    return { x: d.x * foot.x, y: d.y * foot.y };
  };
  const heel = sole(rig.foot.heel);
  const thigh = (rig.leg.knee.y - legTop(rig).y) * leg;
  const { torso } = rig.parts;
  const shin = (rig.leg.ankle.y - rig.leg.knee.y) * leg;
  return {
    thigh,
    shin,
    leg: thigh + shin,
    upperArm: (rig.arm.elbow.y - rig.parts.arm.pivot.y) * arm,
    forearm: (rig.arm.wrist.y - rig.arm.elbow.y) * arm,
    hand:
      (rig.parts.hand.height - rig.parts.hand.pivot.y) * scaleOf(rig, 'hand').y,
    ankle: heel.y,
    heel,
    ball: sole(rig.foot.ball),
    ...(rig.foot.toe && { toe: sole(rig.foot.toe) }),
    robe: robeOf(rig, thigh),
    // The leg part is as wide as the thigh, and the knee is narrower.
    knee: rig.parts.leg ? 0.3 * rig.parts.leg.width * legScale(rig).x : 0,
    belly: (torso.width - torso.pivot.x) * scaleOf(rig, 'torso').x,
    nearShoulder: {
      x: (rig.torso.shoulderNear.x - torso.pivot.x) * scaleOf(rig, 'torso').x,
      y: (rig.torso.shoulderNear.y - torso.pivot.y) * scaleOf(rig, 'torso').y,
    },
  };
}

function robeOf(rig: JointedRig, thigh: number): boolean {
  if (!rig.skirt || !rig.parts.skirt) return false;
  const hem = Math.max(rig.skirt.back[1].y, rig.skirt.front[1].y);
  const length = (hem - rig.parts.skirt.pivot.y) * scaleOf(rig, 'skirt').y;
  return length > 1.4 * thigh;
}

/** Where a point of the sole is, for a foot with its ankle at `ankle`. */
export const solePoint = (ankle: Pt, pitch: number, p: Pt): Pt => {
  const d = rotate(p, pitch);
  return { x: ankle.x + d.x, y: ankle.y + d.y };
};

/**
 * The ankle of a foot that has the point `pivot` of its sole at `contact` on the
 * ground. When the heel is up, the foot can stand on its tip instead.
 */
export function rolledAnkle(
  body: Body,
  contact: Pt,
  pivot: Pt,
  pitch: number,
): Pt {
  const ankle = sub(contact, rotate(pivot, pitch));
  const dip =
    body.toe && pitch > 0 ? solePoint(ankle, pitch, body.toe).y - contact.y : 0;
  return { x: ankle.x, y: ankle.y - Math.max(0, dip) };
}

/**
 * The angles of a limb of two bones from its root to `target`, which is
 * relative to the root. The joint bends to the front if `bend` is 1, as a knee
 * does, and to the back if it is -1, as an elbow does.
 */
export function limbAngles(
  target: Pt,
  first: number,
  second: number,
  bend: 1 | -1,
): [number, number] {
  const near = Math.abs(first - second) + 0.01;
  const dist = Math.min(
    Math.max(Math.hypot(target.x, target.y), near),
    first + second - 0.01,
  );
  const base = Math.atan2(-target.x, target.y);
  const angle = (a: number, b: number, c: number) =>
    Math.acos(Math.min(Math.max((a * a + b * b - c * c) / (2 * a * b), -1), 1));
  return [
    base - bend * angle(first, dist, second),
    base + bend * angle(second, dist, first),
  ];
}
