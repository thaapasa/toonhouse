import type { Colors } from './colors.ts';
import {
  add,
  Bend,
  legAngles,
  lerp,
  type Pt,
  ramp,
  rotate,
  sub,
} from './math.ts';
import { Sheet } from './paths.ts';

/**
 * The explorer: how the pieces fit together and how a pose bends them. World
 * units are about the pixels of the reference picture, in which she is 950
 * units tall. The ground is at y = 0 and y grows downwards. Points in the pieces
 * are in the units of their SVGs.
 */

/** Each drawing, and the size of the grid that bends it. */
const PIECES = {
  collar: 40,
  torso: 40,
  leg: 24,
  arm: 24,
  hand: 100,
  'hand-open': 100,
  boot: 100,
  'head-side': 50,
  'blush-side': 50,
  'lids-side-half': 50,
  'lids-side-shut': 50,
  'head-front': 50,
  'blush-front': 50,
  'lids-front-half': 50,
  'lids-front-shut': 50,
};
type Piece = keyof typeof PIECES;

export type HeadView = 'side' | 'front';
export type Lids = 'open' | 'half' | 'shut';

export interface FootPose {
  /** The ankle, in the world. */
  ankle: Pt;
  /** Positive turns the toes down. */
  pitch: number;
}

/** Angles of the bones, 0 hanging down. Negative angles swing forward. */
export interface ArmPose {
  upper: number;
  fore: number;
  hand: number;
  /**
   * Above 0, the open palm takes the place of the relaxed hand. It starts out
   * narrow, as if seen from its edge, and is fully turned to the viewer at 1.
   */
  open: number;
}

export interface Pose {
  /** The hip joint. */
  hip: Pt;
  /** The lean of the hips and of the upper body. Positive leans forward. */
  pelvis: number;
  spine: number;
  /** 0 to 1, how full the chest is. */
  breath: number;
  head: {
    angle: number;
    view: HeadView;
    /**
     * How far the face has turned away from its drawing towards the other view,
     * from 0 to 1.
     */
    turn: number;
    /** 1 is the drawn size. */
    stretch: Pt;
    lids: Lids;
    /** How far the ends of the hair swing back. */
    hair: number;
  };
  near: { arm: ArmPose; foot: FootPose };
  far: { arm: ArmPose; foot: FootPose };
}

const LEG = {
  hip: 256,
  knee: 821,
  scale: 0.366,
  thigh: 207,
  /** The ankle is a little below the end of the trousers. */
  shin: 237,
};
export const LEG_LENGTH = LEG.thigh + LEG.shin;

const ARM = {
  shoulder: 105,
  elbow: 640,
  cuff: 1150,
  wide: 0.235,
  long: 0.249,
};
const UPPER_ARM = (ARM.elbow - ARM.shoulder) * ARM.long;
const ARM_LENGTH = (ARM.cuff - ARM.shoulder) * ARM.long;

const TORSO = {
  waist: { x: 515, y: 1131 },
  wide: 0.205,
  long: 0.216,
  neck: { x: 415, y: 165 },
  nearShoulder: { x: 245, y: 370 },
  farShoulder: { x: 430, y: 380 },
};
/** The waist from the hip joint, when she stands upright. */
const WAIST: Pt = { x: 9, y: -92 };

export const BOOT = {
  scale: 0.132,
  ankle: { x: 195, y: 378 },
  heel: { x: 62, y: 778 },
  ball: { x: 640, y: 778 },
};
/** The height of the ankle when the sole is on the ground. */
export const ANKLE = (BOOT.heel.y - BOOT.ankle.y) * BOOT.scale;

/** The far leg stands a little higher in the picture, because it is behind. */
export const FAR_GROUND = -9;

const HEAD = {
  scale: 0.175,
  side: {
    neck: { x: 500, y: 994 },
    /** Where the scarf covers the neck. The rest of the head is in front. */
    behindScarf: [
      { x: 345, y: 950 },
      { x: 540, y: 948 },
      { x: 560, y: 912 },
      { x: 680, y: 912 },
      { x: 680, y: 1300 },
      { x: 345, y: 1300 },
    ],
  },
  front: {
    neck: { x: 494, y: 1015 },
    behindScarf: [
      // Along the jaw, so that the scarf reaches up under the chin.
      { x: 377, y: 860 },
      { x: 400, y: 875 },
      { x: 440, y: 901 },
      { x: 494, y: 918 },
      { x: 550, y: 901 },
      { x: 590, y: 875 },
      { x: 617, y: 857 },
      { x: 619, y: 955 },
      { x: 660, y: 966 },
      { x: 660, y: 1300 },
      { x: 330, y: 1300 },
      { x: 330, y: 966 },
      { x: 375, y: 955 },
    ],
  },
};

/** Maps the points of a piece to the world. */
type Place = (p: Pt) => Pt;

/** A piece that doesn't bend, turned around `pivot`, which goes to `to`. */
const rigid =
  (pivot: Pt, to: Pt, angle: number, scale: number, wide = 1): Place =>
  (p) =>
    add(
      to,
      rotate(
        { x: (p.x - pivot.x) * scale * wide, y: (p.y - pivot.y) * scale },
        angle,
      ),
    );

/** The value at `y` of a line through points that are sorted by `y`. */
function through(points: readonly (readonly [number, number])[], y: number) {
  const next = points.findIndex(([py]) => py > y);
  if (next === 0) return points[0]![1];
  if (next === -1) return points.at(-1)![1];
  const [y0, x0] = points[next - 1]!;
  const [y1, x1] = points[next]!;
  return lerp(x0, x1, (y - y0) / (y1 - y0));
}

/** The middle line of the drawn leg and arm. The bends use it as the bone. */
const LEG_MIDDLE = [
  [256, 192],
  [821, 176],
  [1392, 158],
] as const;
const ARM_MIDDLE = [
  [105, 146],
  [640, 128],
  [1150, 184],
] as const;

/** The pictures of the explorer, and how a pose moves them. */
export class Explorer {
  private readonly sheets: Record<Piece, Sheet>;

  private constructor(sheets: Record<Piece, Sheet>) {
    this.sheets = sheets;
  }

  static async load() {
    const sheets = await Promise.all(
      Object.entries(PIECES).map(async ([name, cell]) => [
        name,
        await Sheet.load(`./explorer/${name}.svg`, cell),
      ]),
    );
    return new Explorer(Object.fromEntries(sheets) as Record<Piece, Sheet>);
  }

  draw(g: CanvasRenderingContext2D, pose: Pose, colors: Colors) {
    const torso = torsoPlace(pose);
    const head = headPlace(pose, torso(TORSO.neck));
    const { view, lids } = pose.head;

    drawShadows(g, pose);
    this.drawArm(g, colors, pose.far.arm, torso(TORSO.farShoulder), true);
    const farHip = add(pose.hip, { x: 0, y: FAR_GROUND });
    this.drawLeg(g, colors, pose, farHip, pose.far.foot, true);
    this.drawLeg(g, colors, pose, pose.hip, pose.near.foot);
    this.sheets.collar.draw(g, torso, colors);
    this.sheets[`head-${view}`].draw(g, head, colors);
    this.sheets.torso.draw(g, torso, colors);

    // The neck goes into the scarf, but the hair and the chin are in front of
    // it. So the head comes again, without the neck.
    g.save();
    g.beginPath();
    g.rect(pose.hip.x - 2000, pose.hip.y - 2000, 4000, 4000);
    HEAD[view].behindScarf.map(head).forEach((p, i) => {
      if (i === 0) g.moveTo(p.x, p.y);
      else g.lineTo(p.x, p.y);
    });
    g.closePath();
    g.clip('evenodd');
    this.sheets[`head-${view}`].draw(g, head, colors);
    this.sheets[`blush-${view}`].draw(g, head, colors);
    if (lids !== 'open') {
      this.sheets[`lids-${view}-${lids}`].draw(g, head, colors);
    }
    g.restore();
    this.drawArm(g, colors, pose.near.arm, torso(TORSO.nearShoulder));
  }

  private drawLeg(
    g: CanvasRenderingContext2D,
    colors: Colors,
    pose: Pose,
    hip: Pt,
    foot: FootPose,
    far = false,
  ) {
    const bend = legBend(pose.pelvis, sub(foot.ankle, hip));
    this.sheets.boot.draw(
      g,
      rigid(BOOT.ankle, foot.ankle, foot.pitch, BOOT.scale),
      colors,
      far,
    );
    this.sheets.leg.draw(
      g,
      (p) => {
        // The waist is drawn too wide for the jacket.
        const wide = LEG.scale * lerp(0.84, 1, ramp(60, 330, p.y));
        const u = (p.x - through(LEG_MIDDLE, p.y)) * wide;
        return add(hip, bend.at(u, (p.y - LEG.hip) * LEG.scale));
      },
      colors,
      far,
    );
  }

  private drawArm(
    g: CanvasRenderingContext2D,
    colors: Colors,
    arm: ArmPose,
    shoulder: Pt,
    far = false,
  ) {
    const bend = new Bend(
      arm.upper,
      [{ at: UPPER_ARM, angle: arm.fore, soft: 17 }],
      -60,
      ARM_LENGTH + 80,
    );
    const wrist = add(shoulder, bend.at(0, ARM_LENGTH));
    if (arm.open > 0) {
      this.sheets['hand-open'].draw(
        g,
        // The palm is drawn with the fingers up.
        rigid(
          { x: 352, y: 850 },
          wrist,
          arm.hand + Math.PI,
          0.115,
          lerp(0.45, 1, arm.open),
        ),
        colors,
        far,
      );
    } else {
      this.sheets.hand.draw(
        g,
        rigid({ x: 194, y: 1140 }, wrist, arm.hand, 0.3),
        colors,
        far,
      );
    }
    this.sheets.arm.draw(
      g,
      (p) => {
        const u = (p.x - through(ARM_MIDDLE, p.y)) * ARM.wide;
        return add(shoulder, bend.at(u, (p.y - ARM.shoulder) * ARM.long));
      },
      colors,
      far,
    );
  }
}

/** A soft dark spot on the ground under each foot. */
function drawShadows(g: CanvasRenderingContext2D, pose: Pose) {
  for (const [foot, y] of [
    [pose.far.foot, -4],
    [pose.near.foot, 2],
  ] as const) {
    const lift = Math.max(0, -foot.ankle.y - ANKLE);
    const size = 1 - Math.min(lift / 160, 0.5);
    g.save();
    g.translate(foot.ankle.x + 28, y);
    g.scale(108 * size, 15 * size);
    const spot = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    spot.addColorStop(0, `rgba(60, 38, 30, ${0.5 * size})`);
    spot.addColorStop(0.65, `rgba(60, 38, 30, ${0.38 * size})`);
    spot.addColorStop(1, 'rgba(60, 38, 30, 0)');
    g.fillStyle = spot;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
}

/** The leg from the hip joint, with the ankle exactly at `goal`. */
function legBend(pelvis: number, goal: Pt) {
  let target = goal;
  let bend!: Bend;
  // The soft knee cuts the corner, so the ankle lands a few units off the
  // place that two straight bones give. A few corrections remove the error.
  for (let i = 0; i < 5; i++) {
    const { thigh, shin } = legAngles(target, LEG.thigh, LEG.shin);
    bend = new Bend(
      thigh,
      [{ at: LEG.thigh, angle: shin, soft: 34 }],
      0,
      LEG_LENGTH + 4,
    );
    target = add(target, sub(goal, bend.at(0, LEG_LENGTH)));
  }
  const { thigh, shin } = legAngles(target, LEG.thigh, LEG.shin);
  // The trousers above the hip joint follow the hips.
  return new HipBend(pelvis, thigh, shin, bend);
}

/** The trousers: the hips turn with the pelvis, and the leg with the thigh. */
class HipBend {
  private readonly bend: Bend;
  private readonly shift: Pt;

  constructor(pelvis: number, thigh: number, shin: number, leg: Bend) {
    this.bend = new Bend(
      pelvis,
      [
        { at: 14, angle: thigh, soft: 42 },
        { at: LEG.thigh, angle: shin, soft: 34 },
      ],
      -100,
      LEG_LENGTH + 4,
    );
    this.shift = sub(leg.at(0, LEG_LENGTH), this.bend.at(0, LEG_LENGTH));
  }

  at(u: number, v: number): Pt {
    // Slide the leg over to the ankle below the hips.
    const w = ramp(0, 120, v);
    const p = this.bend.at(u, v);
    return { x: p.x + this.shift.x * w, y: p.y + this.shift.y * w };
  }
}

function torsoPlace(pose: Pose): Place {
  const waist = add(pose.hip, rotate(WAIST, pose.pelvis));
  // The bend is wide, because the front of the jacket has to fold.
  const bend = new Bend(
    pose.spine,
    [{ at: 0, angle: pose.pelvis, soft: 62 }],
    -260,
    80,
  );
  return (p) => {
    const v = (p.y - TORSO.waist.y) * TORSO.long;
    const u = (p.x - TORSO.waist.x) * TORSO.wide;
    const chest = pose.breath * ramp(0, -150, v);
    return add(waist, bend.at(u * (1 + 0.012 * chest), v - 3 * chest));
  };
}

/** The middle of the head, for a camera that follows it. */
export function headMiddle(pose: Pose): Pt {
  const neck = torsoPlace(pose)(TORSO.neck);
  return add(neck, rotate({ x: 0, y: -75 }, pose.head.angle));
}

function headPlace(pose: Pose, neck: Pt): Place {
  const { view, angle, stretch, turn, hair } = pose.head;
  const pivot = HEAD[view].neck;
  const warp = view === 'side' ? turnSide : turnFront;
  return (p) => {
    // World units from the neck, before the head turns.
    const at = {
      x: (p.x - pivot.x) * HEAD.scale,
      y: (p.y - pivot.y) * HEAD.scale,
    };
    const q = warp(at, turn);
    // The ends of the hair swing more than the roots.
    const swing = hair * ramp(-100, -16, at.y) * hairAt(view, at);
    return add(
      neck,
      rotate({ x: q.x * stretch.x - swing, y: q.y * stretch.y }, angle),
    );
  };
}

const hairAt = (view: HeadView, p: Pt) =>
  view === 'side'
    ? 1 - ramp(-30, -8, p.x)
    : 1 - ramp(-60, -39, p.x) + ramp(40, 61, p.x);

/** How much a point belongs to the face around `c`, from 0 to 1. */
const closeTo = (p: Pt, c: Pt, rx: number, ry: number) =>
  1 - ramp(0, 1, Math.hypot((p.x - c.x) / rx, (p.y - c.y) / ry));

/** Moves the face of the side view back towards the middle of the head. */
const turnSide = (p: Pt, turn: number): Pt => ({
  x:
    p.x -
    turn *
      (14.5 * closeTo(p, { x: 42, y: -75 }, 69, 87) +
        0.22 * Math.max(0, p.x - 42) * ramp(-110, -76, p.y)),
  y: p.y,
});

/** Moves the face of the front view to where the body faces. */
const turnFront = (p: Pt, turn: number): Pt => ({
  x: p.x + turn * 15.5 * closeTo(p, { x: 0, y: -68 }, 69, 90),
  y: p.y,
});
