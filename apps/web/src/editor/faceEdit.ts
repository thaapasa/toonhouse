// The edits of the faces of the actors: the talk spans and the expressions.
// The talk spans are blocks that don't overlap, as the camera moves are.
import { CONTENT_LIMITS } from '@toonhouse/api';
import {
  type Actor,
  type Expression,
  type ExpressionKind,
  MAX_EXPRESSION_STRENGTH,
  type Scene,
  type TalkSpan,
} from '@toonhouse/model';
import { clamp } from '@toonhouse/renderer';

import {
  type BlockDrag,
  dragBlock,
  newBlockLength,
  TIME_STEP,
} from './blockEdit.ts';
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

/** The expressions of an actor of the scene. */
export const expressionsOf = (
  scene: Scene,
  actorId: string,
): readonly Expression[] =>
  scene.actors.find((a) => a.id === actorId)?.expressions ?? [];

/** Changes the expressions of an actor, without the list if it gets empty. */
export const updateExpressions = (
  scene: Scene,
  actorId: string,
  fn: (list: Expression[]) => Expression[],
): Scene =>
  updateActor(scene, actorId, (a) => {
    const list = fn([...(a.expressions ?? [])]);
    const out = { ...a };
    if (list.length) out.expressions = list;
    else delete out.expressions;
    return out;
  });

/**
 * Sets the expression at the time of `mark`. A mark at the same time gives
 * its place to it, so that the user can change the expression at the playhead
 * by picking another one.
 */
export function setExpression(
  list: readonly Expression[],
  mark: Expression,
): Expression[] {
  const at = savedTime(mark.t);
  return [...list.filter((e) => e.t !== at), { ...mark, t: at }];
}

/**
 * Moves an expression to `t`, between the expressions before and after it,
 * so that they keep their order.
 */
export function moveExpression(
  list: readonly Expression[],
  id: string,
  t: number,
): Expression[] {
  const sorted = [...list].sort((a, b) => a.t - b.t);
  const i = sorted.findIndex((e) => e.id === id);
  if (i < 0) return [...list];
  const lo = (sorted[i - 1]?.t ?? -TIME_STEP) + TIME_STEP;
  const hi = (sorted[i + 1]?.t ?? Infinity) - TIME_STEP;
  const at = savedTime(clamp(t, lo, Math.max(lo, hi)));
  return list.map((e) => (e.id === id ? { ...e, t: at } : e));
}

/** Sets the strength from 0 to `MAX_EXPRESSION_STRENGTH`, in whole percents. 1 is left out. */
export function setStrength(
  list: readonly Expression[],
  id: string,
  strength: number,
): Expression[] {
  const s = Math.round(clamp(strength, 0, MAX_EXPRESSION_STRENGTH) * 100) / 100;
  return list.map((e) => {
    if (e.id !== id) return e;
    const out = { ...e };
    if (s === 1) delete out.strength;
    else out.strength = s;
    return out;
  });
}

export const setKind = (
  list: readonly Expression[],
  id: string,
  kind: ExpressionKind,
): Expression[] => list.map((e) => (e.id === id ? { ...e, kind } : e));

export const removeExpression = (list: readonly Expression[], id: string) =>
  list.filter((e) => e.id !== id);
