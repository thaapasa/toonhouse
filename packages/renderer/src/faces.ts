// The face of an actor at a time `t`: whether it talks, how far its mouth is
// open, and its expression. They come from the talk spans, the attached
// bubbles and the expressions of the actor, apart from the clip that it plays.
import type {
  Actor,
  Bubble,
  Expression,
  ExpressionWeights,
  Face,
} from '@toonhouse/model';

import { bubbleEnd } from './bubbles/bubble.ts';
import { talking } from './face.ts';
import { clamp01, smoothstep } from './math.ts';
import { hashText } from './random.ts';

/** A time from `start` to `end`, in seconds from the start of the scene. */
export interface Interval {
  start: number;
  end: number;
}

/** How long the mouth takes to start and to stop moving, in seconds. */
const TALK_FADE = 0.1;

/** How long the face takes to change from one expression to the next, in seconds. */
export const EXPRESSION_BLEND = 0.4;

/** A face that doesn't talk and shows no expression. */
export const RESTING_FACE: Face = {
  talking: false,
  open: 0,
  expression: { neutral: 1 },
};

/**
 * The times when an actor talks, in order: its talk spans, and its attached
 * bubbles that talk. Times that overlap or touch join into one, so that the
 * mouth doesn't close between two bubbles that follow each other.
 */
export function talkIntervals(
  actor: Pick<Actor, 'id' | 'talks'>,
  bubbles: readonly Bubble[],
): Interval[] {
  const all: Interval[] = [
    ...(actor.talks ?? []).map((s) => ({ start: s.t, end: s.t + s.length })),
    ...bubbles
      .filter((b) => b.actorId === actor.id && b.talk !== false)
      .map((b) => ({ start: b.t, end: bubbleEnd(b) })),
  ].sort((a, b) => a.start - b.start);
  const merged: Interval[] = [];
  for (const i of all) {
    const last = merged.at(-1);
    if (last && i.start <= last.end) last.end = Math.max(last.end, i.end);
    else merged.push({ ...i });
  }
  return merged;
}

/**
 * Whether the actor talks at `t`, and how far its mouth is open. The mouth
 * opens and closes smoothly at the ends of each time, so that it doesn't jump
 * open. `phase` shifts the words, so that two actors that talk at the same
 * time don't move their mouths together.
 */
export function talkAt(
  intervals: readonly Interval[],
  t: number,
  phase = 0,
): Pick<Face, 'talking' | 'open'> {
  const i = intervals.find((i) => i.start <= t && t < i.end);
  if (!i) return { talking: false, open: 0 };
  // A time without an end, such as the preview of the studio, doesn't fade
  // out. The fade would divide infinity by infinity.
  const fade =
    smoothstep(i.start, i.start + TALK_FADE, t) *
    (Number.isFinite(i.end) ? 1 - smoothstep(i.end - TALK_FADE, i.end, t) : 1);
  return { talking: true, open: clamp01(talking(t + phase) * fade) };
}

/** The shift of the words of an actor, from its id. */
export const talkPhase = (actorId: string) => (hashText(actorId) % 1000) / 10;

/** The expression strength of a mark, 1 if not set. */
export const strengthOf = (e: Pick<Expression, 'strength'>) => e.strength ?? 1;

/** The expressions in the order of their times. */
export const sortedExpressions = (expressions: readonly Expression[]) =>
  [...expressions].sort((a, b) => a.t - b.t);

/** The weights of the full face of a mark. */
export function fullExpression(
  e: Pick<Expression, 'kind' | 'strength'>,
): ExpressionWeights {
  if (e.kind === 'neutral') return { neutral: 1 };
  const s = strengthOf(e);
  // Past full strength the expression grows on its own, without a negative
  // share of neutral.
  return { [e.kind]: s, neutral: Math.max(0, 1 - s) };
}

function mixWeights(
  a: ExpressionWeights,
  b: ExpressionWeights,
  u: number,
): ExpressionWeights {
  const result: ExpressionWeights = {};
  for (const kind of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const k = kind as keyof ExpressionWeights;
    const w = (a[k] ?? 0) * (1 - u) + (b[k] ?? 0) * u;
    if (w > 0) result[k] = w;
  }
  return result;
}

/**
 * The expression of an actor at `t`. The face is neutral until the first
 * expression. From the start of each expression, it changes to it over
 * `EXPRESSION_BLEND` seconds. If the next expression starts before that, the
 * face changes on from where it got.
 */
export function expressionAt(
  expressions: readonly Expression[],
  t: number,
): ExpressionWeights {
  let weights: ExpressionWeights = { neutral: 1 };
  const sorted = sortedExpressions(expressions);
  for (const [i, e] of sorted.entries()) {
    if (e.t > t) break;
    const until = Math.min(t, sorted[i + 1]?.t ?? Infinity);
    const u = smoothstep(e.t, e.t + EXPRESSION_BLEND, until);
    weights = mixWeights(weights, fullExpression(e), u);
  }
  return weights;
}

/** The face of an actor at `t`. */
export function faceAt(
  actor: Pick<Actor, 'id' | 'talks' | 'expressions'>,
  bubbles: readonly Bubble[],
  t: number,
): Face {
  return {
    ...talkAt(talkIntervals(actor, bubbles), t, talkPhase(actor.id)),
    expression: expressionAt(actor.expressions ?? [], t),
  };
}
