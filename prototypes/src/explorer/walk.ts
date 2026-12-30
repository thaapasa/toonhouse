import { add, deg, lerp, type Pt, ramp, rotate } from './math.ts';
import { ANKLE, BOOT, FAR_GROUND, type FootPose } from './rig.ts';

/** The size of the woodland picture in the world, with its mirror image. */
export const GROUND_PERIOD = 2 * 1792 * 1.5;
const CYCLES_PER_PERIOD = 12;
/** Seconds for two steps. */
export const CYCLE = 1;
/** Units per second. The endless walk covers the ground picture once. */
const SPEED = GROUND_PERIOD / (CYCLES_PER_PERIOD * CYCLE);
export const ENDLESS_WALK = CYCLES_PER_PERIOD * CYCLE;
/** The part of the cycle that a foot is on the ground. */
const STANCE = 0.61;

/** Where the feet stand when she stands still, from the hip. */
const REST = { near: 2, far: 24 };

/** One time that a foot is on the ground. */
interface Step {
  land: number;
  lift: number;
  /** The place of the ankle when the sole is flat. */
  x: number;
}

export interface Walk {
  /** How far she has come. */
  distance(t: number): number;
  /** 1 at full speed and 0 when standing. */
  pace(t: number): number;
  /** Counts the cycles. A whole number is when the near heel lands. */
  phase(t: number): number;
  foot(side: 'near' | 'far', t: number): FootPose;
}

/** The integral of a speed that rises from 0 to 1 in `r` seconds. */
const run = (s: number, r: number) => {
  if (s <= 0) return 0;
  if (s >= r) return s - r / 2;
  const u = s / r;
  return r * (u ** 3 - u ** 4 / 2);
};

/** She stands still. */
export function standing(): Walk {
  return plan(
    { near: [forever(REST.near)], far: [forever(REST.far)] },
    () => 0,
    () => 0,
    0,
  );
}

const forever = (x: number): Step => ({ land: -1e6, lift: 1e6, x });

/** A walk that never starts or stops. */
export function endlessWalk(): Walk {
  const steps = (offset: number) =>
    Array.from({ length: CYCLES_PER_PERIOD + 4 }, (_, i) => {
      const land = (i - 2 + offset) * CYCLE;
      return {
        land,
        lift: land + STANCE * CYCLE,
        x: (land + (STANCE * CYCLE) / 2) * SPEED,
      };
    });
  return plan(
    { near: steps(0), far: steps(0.5) },
    (t) => t * SPEED,
    () => 1,
    0,
  );
}

/** A walk of `cycles` cycles that starts and ends standing. */
export function walkFrom(start: number, cycles: number): Walk {
  const first = start + 0.12 + (1 - STANCE) * CYCLE;
  const end = first + cycles * CYCLE + 0.1;
  const speedUp = 0.75;
  const slowDown = 0.8;
  const distance = (t: number) =>
    SPEED * (run(t - start, speedUp) - run(t - (end - slowDown), slowDown));
  const goal = distance(end + 1);

  const steps = (offset: number, count: number, rest: number): Step[] => {
    const landed = Array.from({ length: count }, (_, i) => {
      const land = first + (i + offset) * CYCLE;
      const last = i === count - 1;
      return {
        land,
        lift: last ? 1e6 : land + STANCE * CYCLE,
        x: last ? goal + rest : distance(land + (STANCE * CYCLE) / 2),
      };
    });
    const firstLift = landed[0]!.land - (1 - STANCE) * CYCLE;
    return [{ land: -1e6, lift: firstLift, x: rest }, ...landed];
  };
  return plan(
    {
      near: steps(0, cycles + 1, REST.near),
      far: steps(0.5, cycles, REST.far),
    },
    distance,
    (t) => ramp(start, first, t) * (1 - ramp(end - slowDown, end, t)),
    first,
  );
}

function plan(
  steps: { near: Step[]; far: Step[] },
  distance: Walk['distance'],
  pace: Walk['pace'],
  first: number,
): Walk {
  return {
    distance,
    pace,
    phase: (t) => (t - first) / CYCLE,
    foot: (side, t) => {
      const foot = footAt(steps[side], t);
      return side === 'near'
        ? foot
        : { ...foot, ankle: add(foot.ankle, { x: 0, y: FAR_GROUND }) };
    },
  };
}

const HEEL_STRIKE = deg(-20);
const TOE_OFF = deg(40);

function footAt(steps: Step[], t: number): FootPose {
  const i = steps.findLastIndex((s) => s.land <= t);
  const step = steps[i]!;
  if (t <= step.lift) return planted(step, t);

  const next = steps[i + 1]!;
  const from = planted(step, step.lift);
  const to = planted(next, next.land);
  const s = (t - step.lift) / (next.land - step.lift);
  const pitch =
    s < 0.25
      ? lerp(from.pitch, deg(52), ramp(0, 0.25, s))
      : lerp(deg(52), to.pitch, ramp(0.2, 0.95, s));
  const ankle = {
    x: lerp(from.ankle.x, to.ankle.x, 0.4 * s + 0.6 * ramp(0, 1, s)),
    y:
      lerp(from.ankle.y, to.ankle.y, ramp(0, 1, s)) -
      24 * Math.sin(Math.PI * s ** 0.8),
  };
  // Keep the whole sole off the ground.
  const low = Math.max(
    solePoint(ankle, pitch, BOOT.heel).y,
    solePoint(ankle, pitch, BOOT.ball).y,
  );
  const clear = 5 * Math.sin(Math.PI * s);
  return {
    ankle: { x: ankle.x, y: ankle.y - Math.max(0, low + clear) },
    pitch,
  };
}

/**
 * A foot on the ground. It lands on the heel, and rolls over the ball of the
 * foot when it leaves. The point it rolls on stays in place, so it can't slide.
 */
function planted(step: Step, t: number): FootPose {
  const pitch =
    HEEL_STRIKE * (1 - ramp(-0.04, 0.13, t - step.land)) +
    TOE_OFF * ramp(0.25, 0, step.lift - t);
  const flat: Pt = { x: step.x, y: -ANKLE };
  const pivot = pitch < 0 ? BOOT.heel : BOOT.ball;
  const contact = solePoint(flat, 0, pivot);
  return { ankle: add(contact, fromAnkle(pitch, pivot, -1)), pitch };
}

const fromAnkle = (pitch: number, p: Pt, sign = 1): Pt =>
  rotate(
    {
      x: sign * (p.x - BOOT.ankle.x) * BOOT.scale,
      y: sign * (p.y - BOOT.ankle.y) * BOOT.scale,
    },
    pitch,
  );

/** Where a point of the sole is. */
export const solePoint = (ankle: Pt, pitch: number, p: Pt): Pt =>
  add(ankle, fromAnkle(pitch, p));
