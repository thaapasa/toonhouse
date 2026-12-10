// The edits of the faces of the actors: the talk spans and the expressions.
// The talk spans are blocks that don't overlap, as the camera moves are.
import { CONTENT_LIMITS } from '@toonhouse/api';
import type { Actor, Scene, TalkSpan } from '@toonhouse/model';
import { clamp } from '@toonhouse/renderer';

import { type BlockDrag, dragBlock, newBlockLength } from './blockEdit.ts';
import { savedTime, updateActor } from './sceneEdit.ts';

/** What the user has selected in the face lane of an actor. */
export interface FaceSelection {
  actorId: string;
  kind: 'talk' | 'expression';
  id: string;
}

/** Whether the selected talk span or expression is in the scene. */
export function hasFaceItem(scene: Scene, sel: FaceSelection): boolean {
  const actor = scene.actors.find((a) => a.id === sel.actorId);
  const list = sel.kind === 'talk' ? actor?.talks : actor?.expressions;
  return list?.some((x) => x.id === sel.id) ?? false;
}

/** The talk spans of an actor of the scene. */
export const talksOf = (scene: Scene, actorId: string): readonly TalkSpan[] =>
  scene.actors.find((a) => a.id === actorId)?.talks ?? [];

/** The actor with its talk spans, without the list if it is empty. */
function withTalks(actor: Actor, talks: TalkSpan[]): Actor {
  const out = { ...actor };
  if (talks.length) out.talks = talks;
  else delete out.talks;
  return out;
}

/** Changes the talk spans of an actor. */
export const updateTalks = (
  scene: Scene,
  actorId: string,
  fn: (talks: TalkSpan[]) => TalkSpan[],
): Scene =>
  updateActor(scene, actorId, (a) => withTalks(a, fn([...(a.talks ?? [])])));

/** The latest time that a talk span can start. */
const lastStart = CONTENT_LIMITS.time - CONTENT_LIMITS.talkLength.min;

/**
 * A new talk span at `t`, as long as a new block, or shorter to fit before
 * the next span. Null if `t` is inside a span or there is no room.
 */
export function newTalk(
  talks: readonly TalkSpan[],
  id: string,
  t: number,
): TalkSpan | null {
  const at = savedTime(Math.min(t, lastStart));
  const length = newBlockLength(talks, at);
  if (length === null) return null;
  return { id, t: at, length: Math.min(length, CONTENT_LIMITS.time - at) };
}

/**
 * The talk spans after the user drags a part of the span `id` to `t`: the
 * whole span, its start or its end. A span stops at the spans beside it.
 */
export function dragTalk(
  talks: readonly TalkSpan[],
  id: string,
  part: BlockDrag,
  t: number,
): TalkSpan[] {
  const moved = dragBlock(talks, id, part, clamp(t, 0, CONTENT_LIMITS.time));
  // The end of a span must stay inside the longest time too.
  return moved.map((s) =>
    s.t + s.length > CONTENT_LIMITS.time
      ? { ...s, length: savedTime(CONTENT_LIMITS.time - s.t) }
      : s,
  );
}

/** Sets the length of a span, up to the span after it. */
export function setTalkLength(
  talks: readonly TalkSpan[],
  id: string,
  length: number,
): TalkSpan[] {
  const span = talks.find((s) => s.id === id);
  return span ? dragTalk(talks, id, 'end', span.t + length) : [...talks];
}

export const removeTalk = (talks: readonly TalkSpan[], id: string) =>
  talks.filter((s) => s.id !== id);
