// The steps of a walk. They follow from the length of the legs, so that no
// foot slides, whatever the proportions of the character are.
import type { Pt } from '@toonhouse/model';

import { deg, lerp, smoothstep } from '../math.ts';
import { type Body, rolledAnkle, solePoint } from './body.ts';

/**
 * How fast every jointed character walks, in rig pixels a second. The scene
 * moves the actors by the clip alone, so the speed can't depend on the rig. A
 * character with short legs takes more steps instead.
 */
export const JOINTED_WALK_SPEED = 360;
/** The length of the walk clip, in seconds. */
export const WALK_DURATION = 4;
/**
 * How far two steps take the character. Short legs take steps that are long for
 * them, because they would whirl otherwise.
 */
const strideOf = (body: Body) => 1.05 * body.leg ** 0.65 * 360 ** 0.35;
/** The part of the cycle that a foot is on the ground. */
const STANCE = 0.61;

/** Where the feet stand at rest, in leg lengths from the origin. */
export const REST = { near: 0.005, far: 0.055 };

export interface Foot {
  /** The ankle, in rig pixels from the ground point of the character. */
  ankle: Pt;
  /** Positive turns the toes down. */
  pitch: number;
  /**
   * How many times the foot has landed, plus how far it is in its swing. It
   * tells a blend when the foot is in the air.
   */
  steps: number;
}

/** The cycles in one loop of the walk clip: a whole number, so that it loops. */
export const walkCycles = (body: Body) =>
  Math.max(
    1,
    Math.round((JOINTED_WALK_SPEED * WALK_DURATION) / strideOf(body)),
  );

/** The seconds of one cycle, which is two steps. */
export const cycleTime = (body: Body) => WALK_DURATION / walkCycles(body);

/** A foot flat on the ground with its ankle at `x`. */
export const flatFoot = (body: Body, x: number): Foot => ({
  ankle: { x, y: -body.ankle },
  pitch: 0,
  steps: 0,
});

const HEEL_STRIKE = deg(-20);
const TOE_OFF = deg(40);

/**
 * A foot on the ground at `q` of the cycle after it landed. It lands on the
 * heel and rolls over the ball of the foot when it leaves. The point that it
 * rolls on stays in place, so it can't slide.
 */
function planted(body: Body, x: number, q: number): Omit<Foot, 'steps'> {
  const pitch =
    HEEL_STRIKE * (1 - smoothstep(-0.04, 0.13, q)) +
    TOE_OFF * (1 - smoothstep(0, 0.25, STANCE - q));
  const pivot = pitch < 0 ? body.heel : body.ball;
  const contact = solePoint({ x, y: -body.ankle }, 0, pivot);
  return { ankle: rolledAnkle(body, contact, pivot, pitch), pitch };
}

/** A foot in a walk, `phase` cycles after the clip starts. */
export function walkingFoot(body: Body, phase: number): Foot {
  const landed = Math.floor(phase);
  const q = phase - landed;
  const stride = JOINTED_WALK_SPEED * cycleTime(body);
  // The foot is flat on the ground when the body is over the middle of the
  // stance. The body moves on, so the foot goes back against it.
  const flat = (STANCE / 2) * stride;
  const back = q * stride;
  if (q <= STANCE) {
    const foot = planted(body, flat - back, q);
    return { ...foot, steps: landed };
  }
  const from = planted(body, flat - back, STANCE);
  const to = planted(body, flat - back + stride, 0);
  const s = (q - STANCE) / (1 - STANCE);
  const pitch =
    s < 0.25
      ? lerp(from.pitch, deg(52), smoothstep(0, 0.25, s))
      : lerp(deg(52), to.pitch, smoothstep(0.2, 0.95, s));
  const ankle = {
    x: lerp(from.ankle.x, to.ankle.x, 0.4 * s + 0.6 * smoothstep(0, 1, s)),
    y:
      lerp(from.ankle.y, to.ankle.y, smoothstep(0, 1, s)) -
      0.054 * body.leg * Math.sin(Math.PI * s ** 0.8),
  };
  const lift = 0.011 * body.leg * Math.sin(Math.PI * s);
  return { ...aboveGround(body, { ankle, pitch }, lift), steps: landed + s };
}

/** The foot moved up so that its whole sole is `clear` above the ground. */
export function aboveGround(
  body: Body,
  foot: Omit<Foot, 'steps'>,
  clear = 0,
): Omit<Foot, 'steps'> {
  const low = Math.max(
    solePoint(foot.ankle, foot.pitch, body.heel).y,
    solePoint(foot.ankle, foot.pitch, body.ball).y,
    solePoint(foot.ankle, foot.pitch, body.toe ?? body.ball).y,
  );
  return {
    ankle: {
      x: foot.ankle.x,
      y: foot.ankle.y - Math.max(0, low + clear),
    },
    pitch: foot.pitch,
  };
}

/**
 * How high the hips can be, with the hip joint at `x`, so that both legs reach
 * their ankles. A leg is never fully straight, because the knee would snap.
 */
export function highestHip(body: Body, x: number, feet: readonly Pt[]): number {
  const reach = body.leg * 0.997;
  return Math.min(
    body.leg + body.ankle - 0.002 * body.leg,
    ...feet.map(
      (a) => Math.sqrt(Math.max(reach ** 2 - (a.x - x) ** 2, 0)) - a.y,
    ),
  );
}

/** Where the hips are in a walk against the ground point. */
export const walkingHipX = (body: Body) => 0.0586 * body.leg;

const SAMPLES = 100;
/** The smoothing reaches this many samples each way. */
const REACH = 12;
const heights = new Map<string, number[]>();

/**
 * The height of the hips over one cycle. The highest possible height jumps
 * when a heel lands, so this is a moving average. It averages the lowest value
 * near each moment, so that the result is never higher than the legs reach.
 *
 * The same body always gives the same heights, so the cache doesn't change any
 * result.
 */
function hipHeights(body: Body): number[] {
  const key = JSON.stringify(body);
  let result = heights.get(key);
  if (!result) {
    // The studio changes the body on each step of a slider.
    if (heights.size > 200) heights.clear();
    const x = walkingHipX(body);
    const highest = Array.from({ length: SAMPLES }, (_, i) => {
      const phase = i / SAMPLES;
      return highestHip(body, x, [
        walkingFoot(body, phase).ankle,
        walkingFoot(body, phase + 0.5).ankle,
      ]);
    });
    const around = (list: readonly number[], i: number) =>
      Array.from(
        { length: 2 * REACH + 1 },
        (_, k) => list[(i + k - REACH + SAMPLES) % SAMPLES]!,
      );
    const lowest = highest.map((_, i) => Math.min(...around(highest, i)));
    result = highest.map((_, i) => {
      let sum = 0;
      let weights = 0;
      around(lowest, i).forEach((h, k) => {
        const w = 1 + Math.cos((Math.PI * (k - REACH)) / (REACH + 1));
        sum += w * h;
        weights += w;
      });
      return sum / weights;
    });
    heights.set(key, result);
  }
  return result;
}

/** The height of the hips in a walk, at `phase` cycles. */
export function walkingHipHeight(body: Body, phase: number): number {
  const list = hipHeights(body);
  const f = (phase - Math.floor(phase)) * SAMPLES;
  const i = Math.floor(f);
  return lerp(list[i % SAMPLES]!, list[(i + 1) % SAMPLES]!, f - i);
}
