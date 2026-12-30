import { deg, lerp, type Pt, pulse, ramp } from './math.ts';
import {
  ANKLE,
  type ArmPose,
  FAR_GROUND,
  type HeadView,
  LEG_LENGTH,
  type Lids,
  type Pose,
} from './rig.ts';
import {
  ENDLESS_WALK,
  endlessWalk,
  standing,
  type Walk,
  walkFrom,
} from './walk.ts';

/** What she does and when. All motions go through `poseAt`, so they blend. */
export interface Motion {
  duration: number;
  walk: Walk;
  /** When a bow starts. */
  bow?: number;
  /** When she starts to turn her head to the camera, and back. */
  look?: readonly [number, number];
  /** When she raises and lowers the arm for a wave. */
  wave?: readonly [number, number];
  blinks: readonly number[];
}

export const MOTIONS = {
  all: {
    duration: 16.2,
    walk: walkFrom(1.6, 3),
    look: [6.5, 11],
    wave: [7.2, 9.9],
    bow: 12,
    blinks: [0.9, 3.4, 8.6, 11.8, 15.4],
  },
  stand: { duration: 7.2, walk: standing(), blinks: [1.1, 3.7, 4.05, 6.2] },
  walk: {
    duration: ENDLESS_WALK,
    walk: endlessWalk(),
    blinks: [1.8, 5.1, 8.9],
  },
  bow: { duration: 4.2, walk: standing(), bow: 0.5, blinks: [3.7] },
  look: { duration: 5, walk: standing(), look: [0.9, 3.7], blinks: [2.3] },
  wave: {
    duration: 5,
    walk: standing(),
    look: [0.4, 4.1],
    wave: [0.8, 3.6],
    blinks: [2.7],
  },
} satisfies Record<string, Motion>;
export type MotionName = keyof typeof MOTIONS;

const TAU = 2 * Math.PI;
const BREATH = 3.6;

export function poseAt(motion: Motion, t: number): Pose {
  const { walk } = motion;
  const pace = walk.pace(t);
  const breaths = Math.max(1, Math.round(motion.duration / BREATH));
  const breath =
    (0.5 - 0.5 * Math.cos((TAU * breaths * t) / motion.duration)) *
    (1 - 0.7 * pace);
  const bow = bowOf(motion, t);
  const look = lookAt(motion.look, t);

  // The body rises as the legs pass and falls as a foot lands, two times in a
  // cycle. The upper body and the head follow a moment later.
  const phase = walk.phase(t);
  const step = (late: number) => Math.cos(2 * TAU * (phase - late)) * pace;
  const pelvis = deg(2 * pace) + deg(30) * bow;
  const spine = pelvis + deg(2.5 * pace + 0.8 * step(0.1)) + deg(34) * bow;

  const near = { foot: walk.foot('near', t) };
  const far = { foot: walk.foot('far', t) };
  const hip: Pt = {
    x: hipX(motion, t),
    y: 1.2 * breath - hipHeight(motion, t),
  };

  return {
    hip,
    pelvis,
    spine,
    breath,
    head: {
      angle:
        spine * 0.35 +
        deg(16) * bow -
        deg(1 * pace + 1.3 * step(0.17)) -
        deg(0.8) * breath +
        look.tilt,
      view: look.view,
      turn: look.turn,
      stretch: look.stretch,
      lids: worst(look.lids, lidsAt(motion.blinks, t)),
      hair: 5 * step(0.25) + 5 * pace - 26 * bow * (1 - bow) + look.hair,
    },
    near: {
      ...near,
      arm: waving(motion.wave, t, armAt(phase + 0.5, pace, spine, breath, 0)),
    },
    far: {
      ...far,
      arm: armAt(phase, pace, spine, breath, deg(-5) + deg(13) * bow),
    },
  };
}

const bowOf = (motion: Motion, t: number) =>
  motion.bow === undefined ? 0 : bowAt(t - motion.bow);

const hipX = (motion: Motion, t: number) =>
  motion.walk.distance(t) +
  12 -
  40 * bowOf(motion, t) +
  14 * motion.walk.pace(t);

/** How high the hips can be. The leg that has to reach farthest decides. */
function highestHip(motion: Motion, t: number) {
  const x = hipX(motion, t);
  const near = motion.walk.foot('near', t).ankle;
  const far = motion.walk.foot('far', t).ankle;
  const reach = LEG_LENGTH * 0.997;
  const above = (dx: number) => Math.sqrt(Math.max(reach ** 2 - dx ** 2, 0));
  return Math.min(
    LEG_LENGTH + ANKLE - 1,
    above(near.x - x) - near.y,
    above(far.x - x) - far.y + FAR_GROUND,
  );
}

const HIP_STEP = 0.005;
const HIP_REACH = 24;

/**
 * The height of the hips. The highest possible height jumps when a heel lands,
 * so this is a moving average. It averages the lowest value near each moment,
 * so that the result is never higher than the legs can reach.
 */
function hipHeight(motion: Motion, t: number) {
  const n = HIP_REACH;
  const highest = Array.from({ length: 4 * n + 1 }, (_, i) =>
    highestHip(motion, t + (i - 2 * n) * HIP_STEP),
  );
  let sum = 0;
  let weights = 0;
  for (let i = 0; i <= 2 * n; i++) {
    const weight = 1 + Math.cos((Math.PI * (i - n)) / (n + 1));
    sum += weight * Math.min(...highest.slice(i, i + 2 * n + 1));
    weights += weight;
  }
  return sum / weights;
}

/** An arm that hangs and swings with the walk. `phase` 0 is fully forward. */
function armAt(
  phase: number,
  pace: number,
  spine: number,
  breath: number,
  rest: number,
): ArmPose {
  const swing = Math.cos(TAU * (phase - 0.04)) * pace;
  const late = Math.cos(TAU * (phase - 0.1)) * pace;
  // In a bow the arms stay near the thighs.
  const upper =
    deg(4) +
    rest -
    deg(4) * pace -
    deg(21) * swing +
    spine * 0.55 -
    deg(1) * breath;
  const fore = upper - deg(9 + 9 * pace) - deg(11) * late + rest * 0.6;
  return { upper, fore, hand: fore + deg(3) - deg(4) * late, open: 0 };
}

/** Lifts the arm from its pose `rest` into a wave and back. */
function waving(
  times: readonly [number, number] | undefined,
  t: number,
  rest: ArmPose,
): ArmPose {
  if (!times) return rest;
  const [start, end] = times;
  // The upper arm leads, and the forearm follows and goes a little too far.
  const upper = pulse(start, start + 0.6, end - 0.5, end + 0.2, t);
  const fore =
    pulse(start + 0.06, start + 0.76, end - 0.6, end + 0.14, t) +
    0.05 * pulse(start + 0.55, start + 0.76, start + 0.78, start + 1, t);
  if (upper <= 0 && fore <= 0) return rest;
  const s = t - start - 0.75;
  const wag =
    Math.sin(TAU * 1.9 * s) *
    pulse(start + 0.68, start + 0.9, end - 0.7, end - 0.45, t);
  const foreAngle = lerp(rest.fore, deg(-168), fore) + deg(15) * wag;
  return {
    upper: lerp(rest.upper, deg(-62), upper) + deg(2) * wag,
    fore: foreAngle,
    hand: lerp(rest.hand, foreAngle, fore) + deg(9) * wag * fore,
    open: ramp(0.4, 0.62, fore),
  };
}

/** 0 is upright and 1 is the deepest point of a bow that starts at 0. */
function bowAt(s: number) {
  const windUp = -0.05 * pulse(0, 0.2, 0.2, 0.45, s);
  return windUp + pulse(0.18, 1.05, 1.75, 2.75, s);
}

const SWAP = 0.2;
const SETTLE = 0.45;

/**
 * Turns the head. The face slides over the head towards the other view, the
 * drawings change behind closed lids, and the new face slides on into place.
 */
function lookAt(times: readonly [number, number] | undefined, t: number) {
  const still = {
    view: 'side' as HeadView,
    turn: 0,
    stretch: { x: 1, y: 1 },
    lids: 'open' as Lids,
    tilt: 0,
    hair: 0,
  };
  if (!times) return still;
  const [start, end] = times;
  const back = t >= (start + end) / 2;
  const s = t - (back ? end : start);
  const swapped = s >= SWAP;
  const turn = swapped
    ? 1 - ramp(SWAP - 0.12, SETTLE, s)
    : ramp(0, SWAP + 0.1, s);
  const squash = pulse(SWAP - 0.12, SWAP, SWAP, SWAP + 0.2, s);
  return {
    view: (swapped !== back ? 'front' : 'side') as HeadView,
    turn,
    stretch: { x: 1 - 0.03 * squash, y: 1 - 0.025 * squash },
    lids: lidsAt([SWAP - 0.1], s),
    tilt:
      deg(2.5) * squash +
      deg(1.5) * (back ? 1 - ramp(0, 0.4, s) : ramp(0.1, 0.6, s)),
    hair: (back ? -1 : 1) * 9 * pulse(0.05, 0.25, 0.3, 0.7, s),
  };
}

/** The lids in the blinks that start at `starts`. */
function lidsAt(starts: readonly number[], t: number): Lids {
  for (const start of starts) {
    const s = t - start;
    if (s < 0 || s >= 0.24) continue;
    return s < 0.05 || s >= 0.17 ? 'half' : 'shut';
  }
  return 'open';
}

const CLOSED: Record<Lids, number> = { open: 0, half: 1, shut: 2 };
const worst = (a: Lids, b: Lids) => (CLOSED[a] >= CLOSED[b] ? a : b);
