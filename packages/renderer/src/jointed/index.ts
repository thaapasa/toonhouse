// Draws a jointed rig: a person with drawn limbs and clothes that bend.
import type {
  ClipId,
  Face,
  Hand,
  Hanging,
  HeadTurn,
  JointedCape,
  JointedFrame,
  JointedPartId,
  JointedRig,
  JointedSkirt,
  Matrix,
  Pt,
} from '@toonhouse/model';

import type { DrawNode, DrawOptions, RigDrawing } from '../draw.ts';
import { partNode, placed, rigOutline } from '../drawKit.ts';
import { RESTING_FACE } from '../faces.ts';
import {
  add,
  clamp,
  deg,
  lerp,
  multiply,
  rotate,
  scaling,
  smoothstep,
  sub,
} from '../math.ts';
import { arrange, layered, type SlotDrawing } from '../order.ts';
import {
  bentToReach,
  heldMatrix,
  holdingHand,
  layeredArm,
  pointingHand,
} from './arms.ts';
import { Bend, bentNode, xAt } from './bend.ts';
import { blendedPose } from './blend.ts';
import {
  type Body,
  bodyOf,
  legScale,
  legTop,
  limbAngles,
  scaleOf,
} from './body.ts';
import { faceNodes, lookAt, openness } from './face.ts';
import type { BodyPose } from './motions.ts';
import { laughShake } from './motions.ts';
import { clipLength } from './time.ts';
import type { Foot } from './walk.ts';

/** Maps the pixels of a part to rig pixels. */
type Place = (p: Pt) => Pt;

/** A piece that doesn't bend, turned around its pivot, which goes to `to`. */
const rigid =
  (pivot: Pt, to: Pt, angle: number, scale: Pt): Place =>
  (p) =>
    add(
      to,
      rotate(
        { x: (p.x - pivot.x) * scale.x, y: (p.y - pivot.y) * scale.y },
        angle,
      ),
    );

/** A place that doesn't bend as a matrix. */
function matrixOf(place: Place): Matrix {
  const o = place({ x: 0, y: 0 });
  const x = sub(place({ x: 1, y: 0 }), o);
  const y = sub(place({ x: 0, y: 1 }), o);
  return [x.x, x.y, y.x, y.y, o.x, o.y];
}

/** How far the upper body leans against the hips before it bends at the waist. */
const STIFF_WAIST = deg(6);
/** The height of a row of a grid at a joint, in rig pixels. */
const ROW = 7;
/** The cells of the grid of a head that turns, along each side. */
const HEAD_CELLS = 10;

export function drawJointed(
  rig: JointedRig,
  frame: JointedFrame,
  { facing, face: ownFace = RESTING_FACE, held }: DrawOptions,
): RigDrawing {
  const body = bodyOf(rig);
  const { motion, cycle } = frame.pose;
  const { play } = frame;
  const clipPose = blendedPose(body, {
    motion,
    t: cycle * clipLength(motion),
    since: play?.since ?? Infinity,
    speed: play?.speed ?? 1,
    travel: play?.travel ?? 0,
    ...(play?.before && { before: play.before }),
  });
  const pose = bentToReach(rig, body, clipPose, frame.arms);
  const look = lookAt(frame.look?.camera ?? false, frame.look?.since);
  const face = laughingFace(ownFace, frame);
  const kneeling = shareOf(frame, 'kneel');
  const { parts } = rig;
  const open = openness(rig, face);
  const sway = pose.sway + 1.2 * look.sway;

  const piece = (
    id: JointedPartId,
    place: Place,
    options: { bent?: [columns: number, rows: number]; angle?: number } = {},
  ): SlotDrawing => {
    const part = parts[id]!;
    return layered(part, (layer) => {
      const hang = rig.hanging?.[layer === undefined ? id : `${id}.${layer}`];
      if (hang) {
        const hung = hangingPlace(hang, place, options.angle ?? 0, {
          scale: scaleOf(rig, id),
          sway,
          trail: pose.trail,
          open,
          ground: kneeling,
        });
        return [
          bentNode(
            id,
            part,
            hung,
            3,
            rowsOf(part.height, scaleOf(rig, id).y),
            layer,
          ),
        ];
      }
      return [
        options.bent
          ? bentNode(id, part, place, ...options.bent, layer)
          : partNode(id, part, matrixOf(place), layer),
      ];
    });
  };

  // The upper body. Small leans turn it as one piece, so that it bends only in
  // a bow, because bent paths are slow to draw.
  const waist = add(pose.hip, rotate(rig.hips.waist, pose.pelvis));
  const turn = pose.pelvis - pose.spine;
  const fold = Math.sign(turn) * Math.max(0, Math.abs(turn) - STIFF_WAIST);
  const torso = torsoPlace(rig, pose, waist, fold);
  const torsoRows = rowsOf(parts.torso.height, scaleOf(rig, 'torso').y);
  const neck = torso(rig.torso.neck);

  // The far side stands a little higher in the picture, because it is behind.
  const hipFar = add(pose.hip, rig.hips.far);
  const near = legBend(rig, body, pose.pelvis, pose.hip, pose.footNear);
  const far = legBend(rig, body, pose.pelvis, hipFar, {
    ...pose.footFar,
    ankle: {
      x: pose.footFar.ankle.x,
      y: pose.footFar.ankle.y + rig.hips.far.y,
    },
  });
  const leg = (l: LegBend): SlotDrawing | undefined =>
    parts.leg && {
      ...piece('leg', l.place, {
        bent: [1, rowsOf(parts.leg.height, scaleOf(rig, 'leg').y)],
      }),
    };
  const foot = (l: LegBend) =>
    piece(
      'foot',
      rigid(parts.foot.pivot, l.ankle, l.pitch, scaleOf(rig, 'foot')),
    );

  const { pivot: headPivot } = parts.head;
  const mouth = rigid(
    headPivot,
    neck,
    pose.head,
    scaleOf(rig, 'head'),
  )(rig.face.mouth.front);
  const armAt = (side: Hand, shoulder: Pt, ground: number) =>
    armBend(
      rig,
      body,
      layeredArm(
        rig,
        body,
        pose,
        side === 'near' ? pose.armNear : pose.armFar,
        shoulder,
        ground,
        side,
        frame.arms?.[side] ?? [],
        { mouth, neck },
      ),
      shoulder,
    );
  const armNear = armAt('near', torso(rig.torso.shoulderNear), 0);
  const armFar = armAt('far', torso(rig.torso.shoulderFar), rig.hips.far.y);
  const arm = (a: ArmBend) =>
    piece('arm', a.place, {
      bent: [1, rowsOf(parts.arm.height, scaleOf(rig, 'arm').y)],
    });
  const flip = scaling(facing, 1);
  const heldAt: NonNullable<RigDrawing['held']> = {};
  const hand = (a: ArmBend, side: Hand): SlotDrawing => {
    const prop = held?.[side];
    const open = prop ? 0 : a.open;
    const id =
      prop || (open === 0 && a.fist >= 0.5)
        ? holdingHand(rig)
        : open > 0
          ? 'handOpen'
          : a.point >= 0.5
            ? pointingHand(rig)
            : 'hand';
    const scale = scaleOf(rig, id);
    // The thumb stays up in a hand that points back.
    const over = id === 'handPoint' && Math.sin(a.hand) > 0 ? -1 : 1;
    const drawn = piece(
      id,
      rigid(
        parts[id]!.pivot,
        a.wrist,
        a.hand + deg(rig.hands[id]?.angle ?? 0),
        open > 0
          ? { x: scale.x * lerp(0.45, 1, open), y: scale.y }
          : { x: scale.x, y: over * scale.y },
      ),
    );
    if (!prop) return drawn;
    const at = heldMatrix(rig, prop, a, sway);
    heldAt[side] = multiply(flip, at);
    const node: DrawNode = {
      type: 'group',
      actor: prop.actor,
      transform: at,
      children: [prop.node],
    };
    // The prop goes with the hand in the draw order of the character.
    return {
      ...drawn,
      nodes: prop.coversHand ? [...drawn.nodes, node] : [node, ...drawn.nodes],
    };
  };

  // The head.
  const headId = look.view === 'side' ? 'head' : 'headFront';
  const headScale = scaleOf(rig, headId);
  const headAngle = pose.head + look.tilt;
  const headAt = rigid(parts[headId].pivot, neck, headAngle, {
    x: headScale.x * look.stretch.x,
    y: headScale.y * look.stretch.y,
  });
  const slide = rig.turn[look.view];
  const blink = Math.max(frame.blink, look.blink);
  const head = piece(headId, headAt, { angle: headAngle });
  if (look.turn > 0 && !rig.hanging?.[headId]) {
    head.nodes = [
      bentNode(
        headId,
        parts[headId],
        (p) => headAt(turnedFace(slide, look.turn, p)),
        HEAD_CELLS,
        HEAD_CELLS,
      ),
    ];
  }

  const cloakAt = rig.torso.cloak && torso(rig.torso.cloak);
  const cloakPlace =
    parts.cloak &&
    cloakAt &&
    rigid(parts.cloak.pivot, cloakAt, pose.spine, scaleOf(rig, 'cloak'));
  const skirt = parts.skirt && rig.skirt;
  const character = arrange(rig, {
    handFar: hand(armFar, 'far'),
    armFar: arm(armFar),
    footFar: foot(far),
    legFar: leg(far),
    footNear: foot(near),
    legNear: leg(near),
    skirt:
      skirt &&
      piece('skirt', skirtPlace(rig, skirt, body, pose, near, far, sway), {
        bent: [4, rowsOf(parts.skirt!.height, scaleOf(rig, 'skirt').y)],
      }),
    torso: piece('torso', torso, {
      angle: pose.spine,
      ...(fold !== 0 && { bent: [2, torsoRows] as [number, number] }),
    }),
    cloak: cloakPlace && piece('cloak', cloakPlace, { angle: pose.spine }),
    head,
    face: {
      nodes: [
        {
          type: 'group',
          transform: matrixOf((p) =>
            headAt({ x: p.x + slide.slide * look.turn, y: p.y }),
          ),
          children: faceNodes(rig, look.view, blink, face),
        },
      ],
    },
    handNear: hand(armNear, 'near'),
    armNear: arm(armNear),
    armFront:
      rig.cape && cloakPlace
        ? armInFront(rig, armNear, arm(armNear), rig.cape, cloakPlace)
        : undefined,
  });

  const middle = {
    x: parts[headId].width / 2,
    y: parts[headId].pivot.y * 0.55,
  };
  const pivots = {
    hip: pose.hip,
    waist,
    neck,
    head: headAt(middle),
    shoulderNear: armNear.shoulder,
    elbowNear: armNear.elbow,
    wristNear: armNear.wrist,
    shoulderFar: armFar.shoulder,
    elbowFar: armFar.elbow,
    wristFar: armFar.wrist,
    hipNear: pose.hip,
    kneeNear: near.knee,
    ankleNear: near.ankle,
    hipFar,
    kneeFar: far.knee,
    ankleFar: far.ankle,
    ...(cloakAt && { cloak: cloakAt }),
  };
  const j = pivots;
  return {
    node: placed(undefined, facing, [
      shadowOf(rig, body, far.ankle, rig.hips.far.y),
      shadowOf(rig, body, near.ankle, 0),
      ...character,
    ]),
    rigOutline: rigOutline(
      pivots,
      [
        [j.hip, j.waist, j.neck, j.head],
        [j.shoulderNear, j.elbowNear, j.wristNear],
        [j.shoulderFar, j.elbowFar, j.wristFar],
        [j.hipNear, j.kneeNear, j.ankleNear],
        [j.hipFar, j.kneeFar, j.ankleFar],
      ],
      facing,
    ),
    ...(held && { held: heldAt }),
  };
}

/** The seconds that the face takes to start and stop laughing. */
const LAUGH_FADE = 0.3;

/** How much of the motion the character does, from 0 to 1, as it blends. */
function shareOf(frame: JointedFrame, motion: ClipId, fade = 0.5): number {
  const { since = Infinity, before } = frame.play ?? {};
  const now = smoothstep(0, fade, since);
  return (
    (frame.pose.motion === motion ? (before ? now : 1) : 0) +
    (before?.motion === motion ? 1 - now : 0)
  );
}

/**
 * The face of a character that laughs: the mouth opens with each shake, and a
 * neutral face turns happy. It is the same face in any other motion.
 */
function laughingFace(face: Face, frame: JointedFrame): Face {
  const share = shareOf(frame, 'laugh', LAUGH_FADE);
  if (share === 0) return face;
  const { pose, play } = frame;
  const t =
    pose.motion === 'laugh'
      ? pose.cycle * clipLength('laugh')
      : play!.before!.t + play!.since * play!.before!.speed;
  const { neutral = 0, happy = 0, ...others } = face.expression;
  return {
    ...face,
    open: Math.max(face.open, share * (0.6 + 0.3 * laughShake(t))),
    expression: {
      ...others,
      neutral: neutral * (1 - share),
      happy: happy + neutral * share,
    },
  };
}

/** The rows of a grid over a part of `height` part pixels. */
const rowsOf = (height: number, scale: number) =>
  clamp(Math.ceil((height * scale) / ROW), 4, 80);

/** A soft dark spot on the ground under a foot, smaller when the foot is up. */
function shadowOf(
  rig: JointedRig,
  body: Body,
  ankle: Pt,
  ground: number,
): DrawNode {
  const lift = Math.max(0, ground - ankle.y - body.ankle);
  const size = 1 - Math.min(lift / (0.36 * body.leg), 0.5);
  return {
    type: 'ellipse',
    cx: Math.round((ankle.x + (body.heel.x + body.ball.x) / 2) * 100) / 100,
    cy: ground / 2 + 1,
    rx: rig.shadow.rx * size,
    ry: rig.shadow.ry * size,
    fill: {
      type: 'radial',
      color: '#2b1d16',
      stops: [
        { at: 0, opacity: 0.34 * size },
        { at: 0.6, opacity: 0.24 * size },
        { at: 1, opacity: 0 },
      ],
    },
  };
}

/** The upper body, which turns by `fold` below the waist. */
function torsoPlace(
  rig: JointedRig,
  pose: BodyPose,
  waist: Pt,
  fold: number,
): Place {
  const { pivot, height } = rig.parts.torso;
  const s = scaleOf(rig, 'torso');
  // The chest rises with the breath.
  const scale = { x: s.x, y: s.y * (1 + 0.007 * pose.breath) };
  if (fold === 0) return rigid(pivot, waist, pose.spine, scale);
  const bend = new Bend(
    pose.spine,
    [{ at: 0, angle: pose.spine + fold, soft: rig.hips.bend }],
    -pivot.y * scale.y - 20,
    (height - pivot.y) * scale.y + 20,
  );
  return (p) =>
    add(waist, bend.at((p.x - pivot.x) * scale.x, (p.y - pivot.y) * scale.y));
}

interface LegBend {
  place: Place;
  knee: Pt;
  ankle: Pt;
  pitch: number;
  thigh: number;
  shin: number;
  /** The middle of the leg `v` rig pixels below the hip. */
  middle: (v: number) => Pt;
}

/** The leg from the hip joint, with the ankle exactly at the foot. */
function legBend(
  rig: JointedRig,
  body: Body,
  pelvis: number,
  hip: Pt,
  foot: Pick<Foot, 'ankle' | 'pitch'>,
): LegBend {
  const goal = sub(foot.ankle, hip);
  const soft = rig.leg.bend / 2;
  let target = goal;
  let thigh = 0;
  let shin = 0;
  let bend!: Bend;
  // The soft knee cuts the corner, so the ankle lands a few pixels off the
  // place that two straight bones give. A few corrections remove the error.
  for (let i = 0; i < 5; i++) {
    [thigh, shin] = limbAngles(target, body.thigh, body.shin, 1);
    bend = new Bend(
      thigh,
      [{ at: body.thigh, angle: shin, soft }],
      0,
      body.leg + STEP_ROOM,
    );
    target = add(target, sub(goal, bend.at(0, body.leg)));
  }
  const top = legTop(rig);
  const scale = legScale(rig);
  // The trousers above the hip joint follow the hips.
  const whole = new Bend(
    pelvis,
    [
      { at: 0.03 * body.leg, angle: thigh, soft: 0.095 * body.leg },
      { at: body.thigh, angle: shin, soft },
    ],
    -top.y * scale.y - STEP_ROOM,
    body.leg + STEP_ROOM,
  );
  const shift = sub(goal, whole.at(0, body.leg));
  const at = (u: number, v: number): Pt => {
    // Slide the leg over to the ankle below the hips.
    const w = smoothstep(0, 0.27 * body.leg, v);
    const p = whole.at(u, v);
    return {
      x: hip.x + p.x + shift.x * w,
      y: hip.y + p.y + shift.y * w,
    };
  };
  const line = [top, rig.leg.knee, rig.leg.ankle];
  return {
    place: (p) => at((p.x - xAt(line, p.y)) * scale.x, (p.y - top.y) * scale.y),
    knee: at(0, body.thigh),
    ankle: foot.ankle,
    pitch: foot.pitch,
    thigh,
    shin,
    middle: (v) => at(0, v),
  };
}

/** Some room past the ends of a bend, in rig pixels. */
const STEP_ROOM = 6;

interface ArmBend {
  place: Place;
  shoulder: Pt;
  elbow: Pt;
  wrist: Pt;
  hand: number;
  open: number;
  fist: number;
  point: number;
  /** How far a wave or the pointing turned what the hand holds. */
  turned: number;
  slip: number;
}

function armBend(
  rig: JointedRig,
  body: Body,
  arm: ReturnType<typeof layeredArm>,
  shoulder: Pt,
): ArmBend {
  const { upper, fore } = arm;
  const { pivot, height } = rig.parts.arm;
  const scale = scaleOf(rig, 'arm');
  const bend = new Bend(
    upper,
    [{ at: body.upperArm, angle: fore, soft: rig.arm.bend / 2 }],
    -pivot.y * scale.y - STEP_ROOM,
    (height - pivot.y) * scale.y + STEP_ROOM,
  );
  const line = [pivot, rig.arm.elbow, rig.arm.wrist];
  return {
    place: (p) =>
      add(
        shoulder,
        bend.at((p.x - xAt(line, p.y)) * scale.x, (p.y - pivot.y) * scale.y),
      ),
    shoulder,
    elbow: add(shoulder, bend.at(0, body.upperArm)),
    wrist: add(shoulder, bend.at(0, body.upperArm + body.forearm)),
    hand: arm.hand,
    open: arm.open,
    fist: arm.fist ?? 0,
    point: arm.point ?? 0,
    turned: arm.turned,
    slip: arm.slip,
  };
}

/** The half of a square that holds any character, in rig pixels. */
const EVERYWHERE = 4000;

/**
 * A copy of the near arm for the front of the drawing. The cape covers the
 * shoulder, the head covers the cape, and a raised arm covers the head, so no
 * single place in the draw order fits the arm. The copy leaves out what is under
 * the cape, except for the forearm. It lies exactly on the arm, so its edge
 * doesn't show.
 */
function armInFront(
  rig: JointedRig,
  arm: ArmBend,
  whole: SlotDrawing,
  { outline, forearm }: JointedCape,
  cloak: Place,
): SlotDrawing {
  // The edges bend with the arm, so they need points on the way.
  const edge = ([a, b]: [Pt, Pt]) => {
    const rows = rowsOf(b.y - a.y, scaleOf(rig, 'arm').y);
    return Array.from({ length: rows + 1 }, (_, r) =>
      arm.place({ x: lerp(a.x, b.x, r / rows), y: lerp(a.y, b.y, r / rows) }),
    );
  };
  const e = EVERYWHERE;
  const all = [
    { x: -e, y: -e },
    { x: e, y: -e },
    { x: e, y: e },
    { x: -e, y: e },
  ];
  // A path is filled where the turns of its outlines around a point don't add
  // up to 0. The cape goes against the others, so it makes a hole, and the
  // forearm fills the hole.
  const outlines = [
    turned(all, 1),
    turned(outline.map(cloak), -1),
    turned([...edge(forearm.back), ...edge(forearm.front).reverse()], 1),
  ];
  const d = outlines.map(
    (o) => `M${o.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join('L')}Z`,
  );
  return {
    nodes: [
      {
        type: 'group',
        clip: { type: 'path', d: d.join('') },
        children: whole.nodes,
      },
    ],
  };
}

/** The outline in the direction that gives its area the sign `sign`. */
function turned(outline: readonly Pt[], sign: 1 | -1): readonly Pt[] {
  const area = outline.reduce((sum, p, i) => {
    const q = outline[(i + 1) % outline.length]!;
    return sum + p.x * q.y - q.x * p.y;
  }, 0);
  return area * sign < 0 ? outline.toReversed() : outline;
}

/**
 * A cloth or hair that hangs from its part, which `parent` places. `ground` is
 * how much the ground stops it, from 0 to 1.
 */
function hangingPlace(
  h: Hanging,
  parent: Place,
  angle: number,
  o: { scale: Pt; sway: number; trail: number; open: number; ground: number },
): Place {
  const d = {
    x: (h.to.x - h.from.x) * o.scale.x,
    y: (h.to.y - h.from.y) * o.scale.y,
  };
  const length = Math.max(1, Math.hypot(d.x, d.y));
  const own = Math.atan2(-d.x, d.y);
  const start = angle + own;
  const end =
    start -
    h.hang * angle +
    deg(h.sway ?? 0) * o.sway +
    deg(h.trail ?? 0) * o.trail;
  const bend = new Bend(
    start,
    [{ at: length / 2, angle: end, soft: length / 2 }],
    0,
    length * 1.2,
  );
  const root = parent(h.from);
  return (p) => {
    const q = rotate(
      {
        x: (p.x - h.from.x) * o.scale.x,
        y: (p.y - h.from.y) * o.scale.y,
      },
      -own,
    );
    const talk = (h.talk ?? 0) * o.open * smoothstep(-0.2, 0.5, q.y / length);
    const at = q.y <= 0 ? parent(p) : add(root, bend.at(q.x, q.y));
    const y = at.y + talk;
    return { x: at.x, y: y - Math.max(0, y) * o.ground };
  };
}

/** Where the skirt measures the legs, along its length. */
const SKIRT_STEPS = 8;

/**
 * The skirt. Its middle line hangs straight down from the hips, or lies over
 * the thighs and hangs from the knees when they are up. Its edges move out as
 * far as the legs need.
 */
function skirtPlace(
  rig: JointedRig,
  skirt: JointedSkirt,
  body: Body,
  pose: BodyPose,
  near: LegBend,
  far: LegBend,
  sway: number,
): Place {
  const { pivot, height } = rig.parts.skirt!;
  const scale = scaleOf(rig, 'skirt');
  const length =
    (Math.max(skirt.back[1].y, skirt.front[1].y) - pivot.y) * scale.y;
  const thigh = (near.thigh + far.thigh) / 2;
  // How much the thighs make a lap.
  const lap = smoothstep(deg(30), deg(65), -Math.max(near.thigh, far.thigh));
  const swing = deg(2) * sway + deg(2) * pose.trail;
  const over = lerp(swing, thigh, lap);
  // A short skirt ends on the lap, so it doesn't bend down at the knees.
  const long = smoothstep(1, 1.4, length / body.thigh);
  const down = lerp(over, swing, long);
  const bend = new Bend(
    pose.pelvis,
    [
      { at: 0.12 * body.leg, angle: over, soft: 0.12 * body.leg },
      { at: body.thigh, angle: down, soft: 0.14 * body.leg },
    ],
    -pivot.y * scale.y - STEP_ROOM,
    Math.max(length, (height - pivot.y) * scale.y) + STEP_ROOM,
  );

  const drawnEdge = ([a, b]: [Pt, Pt], v: number) =>
    (xAt([a, b], pivot.y + v / scale.y) - pivot.x) * scale.x;
  // A wide cloth would fold over itself where it turns to the lap, so there it
  // gets as narrow as the thighs. It gets its width back below the knees.
  const tight = (side: number, v: number) => {
    const on =
      lap *
      smoothstep(0, 0.3 * body.thigh, v) *
      (1 - smoothstep(1.2 * body.thigh, 1.8 * body.thigh, v));
    return lerp(1, Math.min(1, (1.2 * skirt.legRoom) / Math.abs(side)), on);
  };
  const edge = (line: [Pt, Pt], v: number) => {
    const side = drawnEdge(line, v);
    return side * tight(side, v);
  };
  // How far the legs reach past the edges at rest, at each step.
  const extra = { back: [0], front: [0] };
  for (let i = 1; i <= SKIRT_STEPS; i++) {
    const v = (i / SKIRT_STEPS) * length;
    const middle = bend.at(0, v);
    const across = rotate({ x: 1, y: 0 }, bend.angleAt(v));
    let back = 0;
    let front = 0;
    for (const leg of [near, far]) {
      const d = sub(sub(leg.middle(Math.min(v, body.leg)), pose.hip), middle);
      const u = d.x * across.x + d.y * across.y;
      const room = skirt.legRoom * smoothstep(0, 0.3, i / SKIRT_STEPS);
      front = Math.max(front, u + room - edge(skirt.front, v));
      back = Math.min(back, u - room - edge(skirt.back, v));
    }
    // The cloth falls from what holds it out, so it can't get narrow at once.
    extra.front.push(Math.max(front, 0.75 * extra.front[i - 1]!));
    extra.back.push(Math.min(back, 0.75 * extra.back[i - 1]!));
  }
  const extraAt = (list: number[], v: number) => {
    const f = clamp((v / length) * SKIRT_STEPS, 0, SKIRT_STEPS);
    const i = Math.min(Math.floor(f), SKIRT_STEPS - 1);
    return lerp(list[i]!, list[i + 1]!, smoothstep(0, 1, f - i));
  };
  // Low hips would push the hem into the ground, so the cloth below the knees
  // gets shorter.
  const free = -(pose.hip.y + bend.at(0, body.thigh).y);
  const below = length - body.thigh;
  const squeeze = below > 0 ? Math.min(1, Math.max(free, 1) / below) : 1;
  // A short skirt that lies on the lap rises up to its hem.
  const fade = lerp(1, long, lap);
  // The thighs that lift the cloth, with the direction to their front edge.
  const lifting = [near, far]
    .map((leg) => ({
      hip: sub(leg.middle(0), pose.hip),
      up: rotate({ x: 1, y: 0 }, leg.thigh),
      weight: smoothstep(deg(8), deg(28), -leg.thigh),
    }))
    .filter((leg) => leg.weight > 0);
  return (p) => {
    const v = (p.y - pivot.y) * scale.y;
    const u = (p.x - pivot.x) * scale.x;
    const [side, list] =
      u < 0
        ? [drawnEdge(skirt.back, v), extra.back]
        : [drawnEdge(skirt.front, v), extra.front];
    // Points past the edge, such as the outline, move as far as the edge.
    const part = Math.abs(side) < 1 ? 1 : clamp(u / side, 0, 1);
    const fall = v > body.thigh ? body.thigh + (v - body.thigh) * squeeze : v;
    const across = u * tight(side, v) + extraAt(list, v) * part;
    const at = bend.at(bend.gathered(across, fall), fall);
    if (u <= 0 || v >= body.thigh) return add(pose.hip, at);
    // The crease at the hips pulls the front edge below the top of the thigh,
    // so the cloth rises there until it covers the thigh.
    const near =
      smoothstep(-0.25 * body.thigh, -0.05 * body.thigh, v) *
      (1 - fade * smoothstep(0.45 * body.thigh, 0.8 * body.thigh, v));
    let out = at;
    for (const { hip, up, weight } of lifting) {
      const d = sub(out, hip);
      const short = skirt.legRoom * part - (d.x * up.x + d.y * up.y);
      const rise = Math.max(0, short) * weight * near;
      out = { x: out.x + up.x * rise, y: out.y + up.y * rise };
    }
    return add(pose.hip, out);
  };
}

/** Moves the points of the face over a head that turns. */
function turnedFace(t: HeadTurn, turn: number, p: Pt): Pt {
  const d = Math.hypot((p.x - t.at.x) / t.rx, (p.y - t.at.y) / t.ry);
  return { x: p.x + t.slide * turn * (1 - smoothstep(0.35, 1, d)), y: p.y };
}
