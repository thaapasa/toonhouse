// The face of an actor at a time `t`: whether it talks and how far its mouth
// is open. The talking comes from the talk spans of the actor and from its
// attached bubbles, apart from the clip that it plays.
import type { Actor, Bubble, Face } from '@toonhouse/model';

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
  const fade =
    smoothstep(i.start, i.start + TALK_FADE, t) *
    (1 - smoothstep(i.end - TALK_FADE, i.end, t));
  return { talking: true, open: clamp01(talking(t + phase) * fade) };
}

/** The shift of the words of an actor, from its id. */
export const talkPhase = (actorId: string) => (hashText(actorId) % 1000) / 10;

/** The face of an actor at `t`. */
export function faceAt(
  actor: Pick<Actor, 'id' | 'talks'>,
  bubbles: readonly Bubble[],
  t: number,
): Face {
  return {
    ...talkAt(talkIntervals(actor, bubbles), t, talkPhase(actor.id)),
    expression: { neutral: 1 },
  };
}
