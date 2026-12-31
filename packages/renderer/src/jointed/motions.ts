// The motions of the jointed characters: the pose of a body at a time in each
// clip. Every length follows from the proportions of the body.
import type { ClipId, Pt } from '@toonhouse/model';

import { deg, lerp, smoothstep } from '../math.ts';
import { type Body, rolledAnkle, solePoint } from './body.ts';
import {
  cycleTime,
  flatFoot,
  type Foot,
  highestHip,
  REST,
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
  const tap = (foot: Foot, amount: number): Foot => {
    const pitch = deg(26) * Math.max(0, amount);
    const contact = solePoint(foot.ankle, 0, body.ball);
    const ankle = rolledAnkle(body, contact, body.ball, pitch);
    return { ...foot, ankle, pitch };
  };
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

const MOTIONS: Partial<Record<ClipId, (body: Body, t: number) => BodyPose>> = {
  idle,
  walk,
  wave,
  bow,
  sit,
  crouch,
  dance,
};

/** The pose of a body `t` seconds into a motion. */
export const motionPose = (body: Body, motion: ClipId, t: number): BodyPose =>
  (MOTIONS[motion] ?? idle)(body, t);
