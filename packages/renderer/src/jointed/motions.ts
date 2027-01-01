// The motions of the jointed characters: the pose of a body at a time in each
// clip. Every length follows from the proportions of the body.
import type { ClipId, Pt } from '@toonhouse/model';

import { clamp01, deg, lerp, smoothstep } from '../math.ts';
import { type Body, limbAngles, rolledAnkle, solePoint } from './body.ts';
import {
  aboveGround,
  cycleTime,
  flatFoot,
  type Foot,
  highestHip,
  REST,
  RUN,
  runningHipHeight,
  WALK_DURATION,
  walkingFoot,
  walkingHipHeight,
  walkingHipX,
} from './walk.ts';

/** Angles of the bones, 0 hanging down. Negative angles swing forward. */
export interface Arm {
  upper: number;
  fore: number;
  hand: number;
  /**
   * Above 0, the open palm takes the place of the relaxed hand. It starts out
   * narrow, as if seen from its edge, and is fully turned to the viewer at 1.
   */
  open: number;
  /** From 0 to 1, how much the hand is a fist, which it shows from 0.5. */
  fist?: number;
  /** The same for the hand with a finger out. */
  point?: number;
  /**
   * How much a prop in the hand follows the swing of the arm, 1 if not set. An
   * elbow far behind the body would pull a staff over the face.
   */
  swing?: number;
  /**
   * A point for the wrist, in rig pixels from the ground point. The arm bends
   * to reach it in place of the angles, as far as `weight` says.
   */
  reach?: { at: Pt; weight: number };
}

export interface BodyPose {
  /** The near hip joint against the ground point. */
  hip: Pt;
  /** The lean of the hips and of the upper body. Positive leans forward. */
  pelvis: number;
  spine: number;
  /** The lean of the head. */
  head: number;
  /** From 0 to 1, how full the chest is. */
  breath: number;
  /** How far the cloth and the hair swing back, from -1 to 1. */
  sway: number;
  /** How much the air of a walk pushes them back, from 0 to 1. */
  trail: number;
  armNear: Arm;
  armFar: Arm;
  footNear: Foot;
  footFar: Foot;
  /** How high a jump or the toes lift the body, in rig pixels, 0 if not set. */
  air?: number;
}

const TAU = 2 * Math.PI;

/** Rises from 0 to 1 over `[a, b]` and falls back over `[c, d]`. */
const pulse = (a: number, b: number, c: number, d: number, v: number) =>
  smoothstep(a, b, v) * (1 - smoothstep(c, d, v));

/** An arm that hangs beside a body that leans by `spine`. */
const hanging = (spine: number, breath: number, rest: number): Arm => {
  // In a bow the arms stay near the thighs.
  const upper = deg(4) + rest + spine * 0.55 - deg(1) * breath;
  const fore = upper - deg(9) + rest * 0.6;
  return { upper, fore, hand: fore + deg(3), open: 0 };
};

const FAR_ARM = deg(-5);

/** The seconds of a loop of the clips that stand still. */
export const IDLE_DURATION = 4;

/** Standing with the lean `spine`, and the hips moved by `x` leg lengths. */
function stand(body: Body, breath: number, x = 0, pelvis = 0, spine = 0) {
  const footNear = flatFoot(body, REST.near * body.leg);
  const footFar = flatFoot(body, REST.far * body.leg);
  const hipX = (0.027 + x) * body.leg;
  const height = highestHip(body, hipX, [footNear.ankle, footFar.ankle]);
  return {
    hip: { x: hipX, y: -height + 0.0027 * body.leg * breath },
    pelvis,
    spine,
    head: 0.35 * spine - deg(0.8) * breath,
    breath,
    sway: 0,
    trail: 0,
    armNear: hanging(spine, breath, 0),
    armFar: hanging(spine, breath, FAR_ARM),
    footNear,
    footFar,
  } satisfies BodyPose;
}

const breathAt = (t: number, period: number) =>
  0.5 - 0.5 * Math.cos((TAU * t) / period);

const idle = (body: Body, t: number): BodyPose => {
  const pose = stand(body, breathAt(t, IDLE_DURATION));
  return { ...pose, head: pose.head + deg(1) * Math.sin((TAU * t) / 4) };
};

function walk(body: Body, t: number): BodyPose {
  // The clip starts when the near foot is flat under the body and the far one
  // passes it, so that a walk can start from standing.
  const phase = t / cycleTime(body) + START_PHASE;
  // The body rises as the legs pass and falls as a foot lands, two times in a
  // cycle. The upper body and the head follow a moment later.
  const step = (late: number) => Math.cos(2 * TAU * (phase - late));
  const pelvis = deg(2);
  const spine = pelvis + deg(2.5) + deg(0.8) * step(0.1);
  const breath = 0.3 * breathAt(t, WALK_DURATION);
  const arm = (at: number, rest: number): Arm => {
    const swing = Math.cos(TAU * (at - 0.04));
    const late = Math.cos(TAU * (at - 0.1));
    const upper = rest - deg(21) * swing + spine * 0.55 - deg(1) * breath;
    const fore = upper - deg(18) - deg(11) * late + rest * 0.6;
    return { upper, fore, hand: fore + deg(3) - deg(4) * late, open: 0 };
  };
  return {
    hip: { x: walkingHipX(body), y: -walkingHipHeight(body, phase) },
    pelvis,
    spine,
    head: spine * 0.35 - deg(1) - deg(1.3) * step(0.17) - deg(0.8) * breath,
    breath,
    sway: step(0.25),
    trail: 1,
    armNear: arm(phase + 0.5, 0),
    armFar: arm(phase, FAR_ARM),
    footNear: walkingFoot(body, phase),
    footFar: walkingFoot(body, phase + 0.5),
  };
}

/** Where in its cycle a walk starts: the middle of the stance of the near foot. */
const START_PHASE = 0.3;

export const WAVE_DURATION = 3.2;

function wave(body: Body, t: number): BodyPose {
  const pose = stand(body, breathAt(t, WAVE_DURATION));
  return { ...pose, armNear: waving(pose.armNear, t, 0.15, 2.8) };
}

/** Lifts the arm from its pose `rest` into a wave and back. */
export function waving(rest: Arm, t: number, start: number, end: number): Arm {
  // The upper arm leads, and the forearm follows and goes a little too far.
  const upper = pulse(start, start + 0.6, end - 0.5, end + 0.2, t);
  const fore =
    pulse(start + 0.06, start + 0.76, end - 0.6, end + 0.14, t) +
    0.05 * pulse(start + 0.55, start + 0.76, start + 0.78, start + 1, t);
  if (upper <= 0 && fore <= 0) return rest;
  const wag =
    Math.sin(TAU * 1.9 * (t - start - 0.75)) *
    pulse(start + 0.68, start + 0.9, end - 0.7, end - 0.45, t);
  const foreAngle = lerp(rest.fore, deg(-151), fore) + deg(15) * wag;
  return {
    upper: lerp(rest.upper, deg(-58), upper) + deg(2) * wag,
    fore: foreAngle,
    hand: lerp(rest.hand, foreAngle, fore) + deg(9) * wag * fore,
    open: smoothstep(0.4, 0.62, fore),
  };
}

export const BOW_DURATION = 2.8;

function bow(body: Body, t: number): BodyPose {
  // A small lean back comes before the bow.
  const down =
    pulse(0.18, 1.05, 1.75, 2.75, t) - 0.05 * pulse(0, 0.2, 0.2, 0.45, t);
  const pelvis = deg(30) * down;
  const pose = stand(body, 0, -0.09 * down, pelvis, pelvis + deg(34) * down);
  return {
    ...pose,
    head: pose.head + deg(16) * down,
    sway: -1.5 * down * (1 - down),
    armFar: hanging(pose.spine, 0, FAR_ARM + deg(13) * down),
  };
}

function sit(body: Body, t: number): BodyPose {
  // The feet stay where they are, and the hips go back onto the seat.
  const breath = breathAt(t, IDLE_DURATION);
  const pelvis = deg(-4);
  const spine = deg(3) + deg(0.6) * breath;
  const pose = stand(body, breath, 0, pelvis, spine);
  const hip = {
    x: REST.near * body.leg - 0.97 * body.thigh,
    y: -(body.shin + body.ankle + 0.03 * body.leg),
  };
  const lap = (along: number): Arm['reach'] => ({
    at: {
      x: hip.x + along * body.thigh,
      y: hip.y - 0.15 * body.leg,
    },
    weight: 1,
  });
  return {
    ...pose,
    hip,
    armNear: { ...pose.armNear, hand: deg(-72), reach: lap(0.55)! },
    armFar: { ...pose.armFar, hand: deg(-72), reach: lap(0.68)! },
  };
}

function crouch(body: Body, t: number): BodyPose {
  const breath = breathAt(t, IDLE_DURATION);
  const pose = stand(body, breath, 0, deg(28), deg(78) + deg(1) * breath);
  const x = -0.3 * body.leg;
  return {
    ...pose,
    hip: { x, y: -(0.235 * body.leg + body.ankle) + 0.004 * body.leg * breath },
    head: deg(12) - deg(1) * breath,
    armNear: {
      ...pose.armNear,
      hand: deg(-10),
      reach: {
        // The fingers touch the ground.
        at: { x: 0.3 * body.leg, y: -0.97 * body.hand },
        weight: 1,
      },
    },
    armFar: {
      ...pose.armFar,
      hand: deg(-14),
      reach: { at: { x: 0.4 * body.leg, y: -0.95 * body.hand }, weight: 1 },
    },
  };
}

export const DANCE_DURATION = 4;

function dance(body: Body, t: number): BodyPose {
  // Two beats a second. The first half has the elbows low, and in the second
  // half the arms go up in turn.
  const beat = (TAU * t) / 0.5;
  const side = Math.sin((TAU * t) / 1);
  const up = pulse(1.75, 2.15, 3.6, 4, t);
  const bounce = 0.5 - 0.5 * Math.cos(beat);
  const pelvis = deg(4) * side;
  const pose = stand(body, 0.3, 0.045 * side, pelvis, deg(3) - deg(5) * side);
  // Each heel comes up in turn, and the ball of the foot stays in place.
  const tap = (foot: Foot, amount: number): Foot =>
    onToes(body, foot, deg(26) * Math.max(0, amount));
  const footNear = tap(pose.footNear, side);
  const footFar = tap(pose.footFar, -side);
  const arm = (swing: number): Arm => {
    const upper = lerp(
      deg(-22) - deg(18) * swing,
      deg(-75) - deg(45) * swing,
      up,
    );
    const fore = lerp(
      upper - deg(108) + deg(14) * swing,
      deg(-165) + deg(14) * swing,
      up,
    );
    return {
      upper,
      fore,
      hand: fore,
      open: smoothstep(0.45, 0.8, up),
    };
  };
  const x = pose.hip.x;
  const height = highestHip(body, x, [footNear.ankle, footFar.ankle]);
  return {
    ...pose,
    hip: { x, y: -height + (0.012 + 0.03 * bounce) * body.leg },
    head: deg(-3) + deg(5) * side - deg(3) * bounce,
    sway: 0.8 * Math.sin((TAU * t) / 1 - 0.8),
    armNear: arm(side),
    armFar: arm(-side),
    footNear,
    footFar,
  };
}

function run(body: Body, t: number): BodyPose {
  // Like the walk, the clip starts with the near foot flat under the body.
  const phase = t / cycleTime(body, RUN) + RUN.stance / 2;
  const step = (late: number) => Math.cos(2 * TAU * (phase - late));
  const pelvis = deg(9);
  const arm = (at: number, rest: number): Arm => {
    const swing = Math.cos(TAU * (at - 0.04));
    const upper = rest + deg(14) - deg(38) * swing;
    const fore = upper - deg(82) - deg(12) * swing;
    return { upper, fore, hand: fore - deg(6), open: 0, fist: 1, swing: 0.5 };
  };
  return {
    hip: { x: 0.03 * body.leg, y: -runningHipHeight(body, phase) },
    pelvis,
    spine: pelvis + deg(5) + deg(1.5) * step(0.1),
    head: deg(3) - deg(2) * step(0.17),
    breath: 0.4,
    sway: 1.2 * step(0.25),
    trail: 1,
    armNear: arm(phase + 0.5, 0),
    armFar: arm(phase, FAR_ARM),
    footNear: walkingFoot(body, phase, RUN),
    footFar: walkingFoot(body, phase + 0.5, RUN),
  };
}

export const JUMP_DURATION = 1.5;
/** When the feet leave the ground, and when they land. */
const TAKE_OFF = 0.4;
const LANDING = 0.92;

function jump(body: Body, t: number): BodyPose {
  const air = clamp01((t - TAKE_OFF) / (LANDING - TAKE_OFF));
  const high = 0.38 * body.leg * 4 * air * (1 - air);
  const flying = Math.sin(Math.PI * air);
  // The knees bend before the jump and when it lands.
  const bend =
    pulse(0, 0.26, 0.28, TAKE_OFF, t) +
    0.8 * pulse(LANDING - 0.02, LANDING + 0.12, LANDING + 0.14, 1.45, t);
  const back = pulse(0, 0.24, 0.24, 0.42, t);
  const up = pulse(0.22, 0.5, 0.75, 1.15, t);
  const pelvis = deg(16) * bend;
  const pose = stand(body, 0, -0.1 * bend, pelvis, pelvis + deg(22) * bend);
  const tuck = 0.16 * body.leg * flying ** 2;
  const foot = (f: Foot, more: number): Foot => {
    const pitch = deg(38) * Math.min(1, 3 * flying);
    const { x, y } = onToes(body, f, pitch).ankle;
    return {
      ...f,
      pitch,
      ankle: { x: x - 0.5 * tuck * more, y: y - high - tuck * more },
    };
  };
  const arm = (rest: Arm): Arm => ({
    upper: rest.upper + deg(38) * back - deg(100) * up,
    fore: rest.fore + deg(20) * back - deg(122) * up,
    hand: rest.hand + deg(20) * back - deg(122) * up,
    open: smoothstep(0.5, 0.8, up),
  });
  const low = 0.27 * bend - 0.02 * flying;
  return {
    ...pose,
    hip: { x: pose.hip.x, y: pose.hip.y + low * body.leg - high },
    head: pose.head - deg(6) * flying,
    sway: -1.2 * Math.sin(TAU * air),
    armNear: arm(pose.armNear),
    armFar: arm(pose.armFar),
    footNear: foot(pose.footNear, 1),
    footFar: foot(pose.footFar, 1.35),
    air: high,
  };
}

/** The foot with its heel up, and the ball where it is. */
function onToes(body: Body, foot: Foot, pitch: number): Foot {
  const contact = solePoint(foot.ankle, 0, body.ball);
  return {
    ...foot,
    pitch,
    ankle: rolledAnkle(body, contact, body.ball, pitch),
  };
}

export const CHEER_DURATION = 2;

function cheer(body: Body, t: number): BodyPose {
  // Two bounces a second on the toes, with the arms up.
  const beat = (TAU * t) / 0.5;
  const bounce = 0.5 - 0.5 * Math.cos(beat);
  const side = Math.sin(beat / 2);
  const pose = stand(body, 0.5, 0, deg(-1), deg(-4) + deg(2) * side);
  const footNear = onToes(body, pose.footNear, deg(24) * bounce);
  const footFar = onToes(body, pose.footFar, deg(24) * bounce);
  // The toes lift the whole body, or the knees would stay bent.
  const air = pose.footNear.ankle.y - footNear.ankle.y;
  // The near arm goes up behind the face, and the far arm in front of it.
  const arm = (out: number, swing: number): Arm => {
    const upper = out + deg(8) * swing;
    const fore = lerp(out, deg(-180), 0.7) + deg(16) * swing;
    return { upper, fore, hand: fore + deg(6) * swing, open: 1 };
  };
  return {
    ...pose,
    hip: {
      x: pose.hip.x + 0.02 * body.leg * bounce,
      y: pose.hip.y - 0.9 * air + 0.035 * body.leg * (1 - bounce),
    },
    air,
    head: deg(-7) + deg(3) * side,
    sway: 0.7 * Math.sin(beat - 1),
    armNear: arm(deg(-188), Math.sin(beat)),
    armFar: arm(deg(-138), Math.sin(beat + 2)),
    footNear,
    footFar,
  };
}

export const LAUGH_DURATION = 2.4;
/** How many times a second a laugh shakes the chest. */
const HA_RATE = 5;

/** The shake of a laugh, from -1 to 1. The mouth opens with it. */
export const laughShake = (t: number) => Math.sin(TAU * HA_RATE * t);

function laugh(body: Body, t: number): BodyPose {
  // The body leans back and then forward while the chest shakes.
  const lean = Math.sin((TAU * t) / LAUGH_DURATION);
  const shake = laughShake(t);
  const spine = deg(4) - deg(9) * lean + deg(1.6) * shake;
  const pose = stand(body, 0.5 + 0.5 * shake, 0, deg(2), spine);
  // The hand stays on the belly, which turns with the upper body.
  const belly = {
    x: 0.8 * body.belly - body.hand - body.nearShoulder.x,
    y: 0.72 * -body.nearShoulder.y,
  };
  const [upper, fore] = limbAngles(belly, body.upperArm, body.forearm, -1).map(
    (a) => a + spine,
  ) as [number, number];
  return {
    ...pose,
    hip: { x: pose.hip.x, y: pose.hip.y + 0.012 * body.leg * (1 + shake) },
    head: deg(-4) - deg(10) * lean + deg(3) * laughShake(t - 0.03),
    sway: 0.3 * shake,
    armNear: {
      upper,
      fore: fore - deg(1.5) * shake,
      hand: deg(-68) + spine,
      open: 0,
      swing: 0.3,
    },
  };
}

function kneel(body: Body, t: number): BodyPose {
  // Both knees are on the ground below the hips, and the toes behind them.
  const breath = breathAt(t, IDLE_DURATION);
  const pose = stand(body, breath, 0, deg(2), deg(5) + deg(0.6) * breath);
  const foot = {
    ...aboveGround(body, {
      ankle: { x: -0.9 * body.shin, y: 0 },
      pitch: deg(72),
    }),
    steps: 0,
  };
  const hip = -(0.985 * body.thigh + body.knee);
  return {
    ...pose,
    hip: { x: 0, y: hip + 0.003 * body.leg * breath },
    footNear: foot,
    footFar: foot,
  };
}

const MOTIONS: Partial<Record<ClipId, (body: Body, t: number) => BodyPose>> = {
  idle,
  walk,
  wave,
  bow,
  sit,
  crouch,
  dance,
  run,
  jump,
  cheer,
  laugh,
  kneel,
};

/** The pose of a body `t` seconds into a motion. */
export const motionPose = (body: Body, motion: ClipId, t: number): BodyPose =>
  (MOTIONS[motion] ?? idle)(body, t);
