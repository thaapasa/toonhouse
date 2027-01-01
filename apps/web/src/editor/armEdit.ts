// The edits of the arms of the actors: picking up, giving and putting down
// props, waving, the gestures and pointing. An arm action runs beside the actions of the body.
import { CONTENT_LIMITS } from '@toonhouse/api';
import type {
  Action,
  ArmAction,
  Background,
  GestureAction,
  Hand,
  HoldAction,
  JointedRig,
  PointAction,
  PointTarget,
  Pt,
  Rig,
  Scene,
} from '@toonhouse/model';
import {
  actorEnd,
  actorScaleAt,
  actorStateAt,
  type CastActor,
  type CastScene,
  clamp,
  type Hold,
  holdsAt,
  minSceneLength,
  REACH_TIME,
  reachOf,
  sceneHolds,
  walkTime,
} from '@toonhouse/renderer';

import {
  type BlockDrag,
  MIN_BLOCK_LENGTH,
  NEW_BLOCK_LENGTH,
  newBlockLength,
  TIME_STEP,
} from './blockEdit.ts';
import {
  SAME_TIME,
  savedPoint,
  savedTime,
  startAction,
  updateActions,
  updateActor,
  withArms,
} from './sceneEdit.ts';

const L = CONTENT_LIMITS;

/** A length that the server saves. */
const savedLength = (length: number) =>
  clamp(savedTime(length), L.armLength.min, L.armLength.max);

/** What the user has selected in the hand lane of an actor. */
export interface ArmSelection {
  actorId: string;
  id: string;
}

/** What the user chooses on the stage for the hands of an actor. */
export type HandMode = 'pick' | 'give' | 'point';

/** What the edits need of the library and the background. */
export interface Place {
  bg: Background;
  rigOf(actor: CastActor): Rig | undefined;
}

export const armsOf = (scene: Scene, actorId: string): readonly ArmAction[] =>
  scene.actors.find((a) => a.id === actorId)?.arms ?? [];

/** Changes the arm actions of an actor, without the list if it gets empty. */
export const updateArms = (
  scene: Scene,
  actorId: string,
  fn: (arms: readonly ArmAction[]) => readonly ArmAction[],
): Scene =>
  updateActor(scene, actorId, (a) => {
    const old = a.arms ?? [];
    const arms = fn(old);
    return arms === old ? a : withArms(a, [...arms]);
  });

export const updateHold = (
  arms: readonly ArmAction[],
  id: string,
  fn: (hold: HoldAction) => HoldAction,
): ArmAction[] =>
  arms.map((a) => (a.id === id && a.type === 'hold' ? fn(a) : a));

export const removeArm = (arms: readonly ArmAction[], id: string) =>
  arms.filter((a) => a.id !== id);

/** The props that an actor holds at `t`, the latest one first. */
export const heldBy = (
  holds: readonly Hold[],
  actorId: string,
  t: number,
): Hold[] =>
  holds
    .filter((h) => h.holder.id === actorId && h.action.t <= t && t < h.end)
    .reverse();

/** How long a hand holds nothing from `t` on. */
const freeFor = (
  holds: readonly Hold[],
  actorId: string,
  hand: Hand,
  t: number,
) =>
  Math.min(
    ...holds
      .filter(
        (h) => h.holder.id === actorId && h.action.hand === hand && h.end > t,
      )
      .map((h) => Math.max(0, h.action.t - t)),
  );

/**
 * The hand that holds nothing for the longest time from `t` on, the near one
 * if they are the same. The next hold of the same hand ends a hold.
 */
const freeHand = (holds: readonly Hold[], actorId: string, t: number): Hand =>
  freeFor(holds, actorId, 'far', t) > freeFor(holds, actorId, 'near', t)
    ? 'far'
    : 'near';

/** How far in front of an actor a thing is good to take, in legs. */
const NEAREST = 0.15;
const FARTHEST = 0.75;
const BEST = 0.5;

/**
 * A short walk that takes the actor to a place where it can reach `x`, or null
 * if it can reach it already. The actor turns to it on the way.
 */
function walkTo(
  actor: CastActor,
  place: Place,
  t: number,
  target: { x: number; y: number | null; apart: number },
): { path: Pt[]; to: Pt } | null {
  const rig = place.rigOf(actor) as JointedRig;
  const { at, facing } = actorStateAt(actor, 'jointed', place.bg, t);
  const y = target.y ?? at.y;
  const leg =
    reachOf(rig).leg * actorScaleAt(place.bg, y) * actor.settings.scale;
  const dx = target.x - at.x;
  const ahead = (dx * facing) / leg;
  if (target.y === null && ahead >= NEAREST && ahead <= FARTHEST * target.apart)
    return null;
  const side = dx === 0 ? facing : dx > 0 ? 1 : -1;
  // At least a small step towards the thing, because a step turns the actor.
  const step = Math.max(Math.abs(dx) - BEST * target.apart * leg, 2);
  const to = savedPoint({ x: at.x + side * step, y });
  return { path: [to], to };
}

/** The actions of the body and the arms of an actor. */
type Doings = Pick<CastActor, 'actions' | 'arms'>;

/**
 * Adds a walk at `t` that ends with the actor reaching for something. The
 * actions and the holds that would start before the hand gets there move to
 * start after it, in the same order. Otherwise they would stop the walk, or
 * the actor would take their props from somewhere else. The ones after them
 * move as far as they need. The start of the other arm actions and the
 * end of a hold move with the action that they are in.
 */
function withWalk(
  actor: CastActor,
  place: Place,
  t: number,
  id: string,
  path: Pt[],
): Doings & { t: number; shift: number } {
  const walk: Action = { id, t, clip: 'walk', path };
  const isLater = (a: Action) => a.t >= t - SAME_TIME;
  const placed = [...actor.actions.filter((a) => !isLater(a)), walk];
  const time = walkTime(
    { ...actor, actions: placed },
    'jointed',
    place.bg,
    walk,
  );
  const start = savedTime(t + (time ?? 0));
  const later: { id: string; t: number; body?: Action }[] = [
    ...actor.actions
      .filter(isLater)
      .map((body) => ({ id: body.id, t: body.t, body })),
    ...(actor.arms ?? []).filter((a) => a.type === 'hold' && a.t > t),
  ].sort((a, b) => a.t - b.t);

  const moved: { id: string; from: number; to: number }[] = [];
  // When the body has nothing more to do, or null if its clip goes on.
  let bodyEnd: number | null = start + REACH_TIME;
  let armsEnd = bodyEnd;
  for (const item of later) {
    const last = moved.at(-1);
    let earliest = last ? last.to + item.t - last.from : armsEnd;
    if (bodyEnd !== null)
      earliest = Math.min(earliest, Math.max(bodyEnd, armsEnd));
    if (earliest <= item.t) break;
    const to = savedTime(earliest);
    moved.push({ id: item.id, from: item.t, to });
    if (item.body) {
      placed.push({ ...item.body, t: to });
      const end = actorEnd({ ...actor, actions: placed }, 'jointed', place.bg);
      bodyEnd = end > to ? end : null;
    } else armsEnd = to + REACH_TIME;
  }
  const first = later[moved.length];
  const shiftAt = (at: number) => {
    const last = moved.findLast((m) => m.from <= at);
    return last && !(first && first.t <= at) ? last.to - last.from : 0;
  };
  const newStart = new Map(moved.map((m) => [m.id, m.to]));
  const arms = actor.arms?.map((a): ArmAction => {
    // They keep their length, and a hold ends where it did in the actions.
    if (a.type !== 'hold') return { ...a, t: savedTime(a.t + shiftAt(a.t)) };
    // A hold that goes on at `t` stays, because the actor has the prop.
    const from = newStart.get(a.id) ?? a.t;
    if (a.length === undefined) return { ...a, t: from };
    const end = a.t + a.length;
    const by = end + shiftAt(end) - from;
    return { ...a, t: from, length: savedLength(by) };
  });
  return {
    actions: [
      ...actor.actions.map((a) => ({ ...a, t: newStart.get(a.id) ?? a.t })),
      walk,
    ],
    ...(arms && { arms }),
    t: start,
    shift: first
      ? 0
      : Math.max(0, ...moved.slice(-1).map((m) => m.to - m.from)),
  };
}

/** The actor with other actions. */
const withDoings = <T extends Doings>(actor: T, { actions, arms }: Doings) => ({
  ...actor,
  actions,
  ...(arms && { arms }),
});

/**
 * Makes a scene with a set length long enough for a hold that starts at `t`,
 * and for the actions that moved by `shift` seconds.
 */
function fitLength(scene: Scene, t: number, shift: number): Scene {
  if (scene.length === undefined) return scene;
  const length = Math.max(
    scene.length + shift,
    minSceneLength(scene),
    t + REACH_TIME,
  );
  return length > scene.length
    ? { ...scene, length: savedTime(length) }
    : scene;
}

/** The latest time that an arm action can start. */
const lastStart = L.time - L.armLength.min;

interface Taken {
  edit(scene: Scene): Scene;
  /** The new action. */
  selection: ArmSelection;
  /** When the hand has the prop. */
  t: number;
}

/** The holds of a scene after an actor gets other actions. */
const holdsWith = (
  scene: CastScene,
  place: Place,
  actor: CastActor,
  doings: Doings | null,
) =>
  sceneHolds(
    doings
      ? scene.actors.map((a) => (a === actor ? withDoings(a, doings) : a))
      : scene.actors,
    place.rigOf,
  );

/**
 * The actor picks up a prop at `t`, or walks to it first if it is too far. At
 * the start of the scene, the actor has the prop from the start.
 */
export function pickUp(
  scene: CastScene,
  place: Place,
  actorId: string,
  propId: string,
  time: number,
  newId: () => string,
): Taken | null {
  const t = savedTime(Math.min(time, lastStart));
  const actor = scene.actors.find((a) => a.id === actorId);
  const prop = scene.actors.find((a) => a.id === propId);
  if (!actor || !prop) return null;
  const holds = sceneHolds(scene.actors, place.rigOf);
  const at = holdsAt(scene.actors, holds, place.rigOf, place.bg, t);
  const from = at.of(propId);
  if (from && from.holder.id !== actorId)
    return giveTo(scene, place, from, actorId, t, newId);
  const ids = { walk: newId(), hold: newId() };
  let walk: ReturnType<typeof walkTo> = null;
  if (t > 0 && !from) {
    const spot = at.rest(prop).at;
    const rig = place.rigOf(actor) as JointedRig;
    const { at: feet } = actorStateAt(actor, 'jointed', place.bg, t);
    const size = actorScaleAt(place.bg, feet.y) * actor.settings.scale;
    const { leg, shoulder } = reachOf(rig);
    const up = (feet.y - spot.y) / size;
    // A prop above the feet can stand on a table, so the actor stays at its
    // depth if the hand gets there from it.
    const level = up > -0.12 * leg && up < shoulder;
    walk = walkTo(actor, place, t, {
      x: spot.x,
      y: level ? null : spot.y - 2,
      apart: 1,
    });
  }
  const walked = walk && withWalk(actor, place, t, ids.walk, walk.path);
  const start = walked?.t ?? t;
  const hold: HoldAction = {
    id: ids.hold,
    t: start,
    hand: freeHand(holdsWith(scene, place, actor, walked), actorId, start),
    type: 'hold',
    prop: propId,
  };
  return {
    edit(s) {
      const next = updateArms(
        walked ? updateActor(s, actorId, (a) => withDoings(a, walked)) : s,
        actorId,
        (arms) => [...arms, hold],
      );
      return walked ? fitLength(next, start, walked.shift) : next;
    },
    selection: { actorId, id: hold.id },
    t: start > 0 ? start + REACH_TIME : 0,
  };
}

/** A hold without an end. */
function endless(hold: HoldAction): HoldAction {
  const rest = { ...hold };
  delete rest.length;
  return rest;
}

/** The holder gives its prop to another actor at `t`, and walks there first. */
export function giveTo(
  scene: CastScene,
  place: Place,
  from: Hold,
  takerId: string,
  time: number,
  newId: () => string,
): Taken | null {
  const t = savedTime(Math.min(time, lastStart));
  const giver = scene.actors.find((a) => a.id === from.holder.id);
  const taker = scene.actors.find((a) => a.id === takerId);
  if (!giver || !taker || giver.id === taker.id) return null;
  const ids = { walk: newId(), turn: newId(), hold: newId() };
  const there = actorStateAt(taker, 'jointed', place.bg, t).at;
  const here = actorStateAt(giver, 'jointed', place.bg, t).at;
  const rig = place.rigOf(giver) as JointedRig;
  const size = actorScaleAt(place.bg, there.y) * giver.settings.scale;
  const level = Math.abs(here.y - there.y) < 0.25 * reachOf(rig).leg * size;
  const walk = walkTo(giver, place, t, {
    x: there.x,
    y: level ? null : there.y,
    apart: 1.8,
  });
  const walked = walk && withWalk(giver, place, t, ids.walk, walk.path);
  const start = walked?.t ?? t;
  const hold: HoldAction = {
    id: ids.hold,
    // At 0 the taker would have it from the start.
    t: Math.max(start, TIME_STEP),
    hand: freeHand(holdsWith(scene, place, giver, walked), takerId, start),
    type: 'hold',
    prop: from.prop.id,
  };
  // The taker turns to the giver, unless it is on its way somewhere.
  const end = walk?.to ?? here;
  const state = actorStateAt(taker, 'jointed', place.bg, start);
  const side = end.x > state.at.x ? 1 : -1;
  const turns =
    state.facing !== side &&
    state.clip === 'idle' &&
    !taker.actions.some((a) => Math.abs(a.t - start) <= SAME_TIME);
  const turn: Action = {
    id: ids.turn,
    t: start,
    clip: 'walk',
    path: [savedPoint({ x: state.at.x + 2 * side, y: state.at.y })],
  };
  const grab = hold.t + REACH_TIME;
  return {
    edit(s) {
      let next = walked
        ? updateActor(s, giver.id, (a) => withDoings(a, walked))
        : s;
      // The giver keeps the prop until the taker has it.
      next = updateArms(next, giver.id, (arms) =>
        updateHold(arms, from.action.id, (h) =>
          h.length !== undefined && h.t + h.length < grab ? endless(h) : h,
        ),
      );
      if (turns)
        next = updateActions(next, takerId, (a) => startAction(a, turn));
      next = updateArms(next, takerId, (arms) => [...arms, hold]);
      return walked ? fitLength(next, hold.t, walked.shift) : next;
    },
    selection: { actorId: takerId, id: hold.id },
    t: grab,
  };
}

/**
 * Ends a hold, so that the hand starts to put the prop down at `t`. Gives the
 * time when the prop is down too.
 */
export function putDown(
  arms: readonly ArmAction[],
  id: string,
  t: number,
): { arms: ArmAction[]; t: number } {
  let end = t;
  const next = updateHold(arms, id, (h) => {
    const length = savedLength(t - h.t + REACH_TIME);
    end = h.t + length;
    return { ...h, length };
  });
  return { arms: next, t: end };
}

/** What a hand does other than holding, without its time. */
export type HandAction =
  | { type: 'wave' }
  | Pick<GestureAction, 'type' | 'gesture'>
  | Pick<PointAction, 'type' | 'target'>;

/**
 * The arm actions on the line of an action, in the order of their times. The
 * ones on a line don't overlap. Each hand has one line for the holds and one
 * for everything else, because a hand can wave with a prop in it.
 */
const sameLine = (arms: readonly ArmAction[], action: ArmAction) =>
  arms
    .filter(
      (a) =>
        a.hand === action.hand &&
        (a.type === 'hold') === (action.type === 'hold'),
    )
    .sort((a, b) => a.t - b.t);

/** Whether a hand with a prop can't do it. */
const needsFreeHand = (what: HandAction) =>
  what.type === 'gesture' && what.gesture !== 'raise';

/**
 * A new arm action at `t`, other than a hold. It goes to a hand that holds
 * nothing, the near one first. If both hold something, the near hand does it
 * with its prop. If no hand can do it, this gives the reason.
 */
export function newHandAction(
  arms: readonly ArmAction[],
  holds: readonly Hold[],
  actorId: string,
  id: string,
  t: number,
  what: HandAction,
): { action: ArmAction } | { needs: 'hands.noRoom' | 'hands.needsFreeHand' } {
  const at = savedTime(Math.min(t, lastStart));
  const free = (['near', 'far'] as const).filter(
    (hand) => freeFor(holds, actorId, hand, at) >= NEW_BLOCK_LENGTH,
  );
  if (free.length === 0) {
    if (needsFreeHand(what)) return { needs: 'hands.needsFreeHand' };
    free.push(freeHand(holds, actorId, at));
  }
  for (const hand of free) {
    const action = { ...what, id, t: at, hand, length: NEW_BLOCK_LENGTH };
    const line = sameLine(arms, action);
    const length = newBlockLength(line as (typeof action)[], at);
    if (length !== null) return { action: { ...action, length } };
  }
  return { needs: 'hands.noRoom' };
}

/** The arm actions after the user picks another target for a pointing. */
export const setTarget = (
  arms: readonly ArmAction[],
  id: string,
  target: PointTarget,
): ArmAction[] =>
  arms.map((a) => (a.id === id && a.type === 'point' ? { ...a, target } : a));

/**
 * The arm actions after the user drags a part of the action `id` to `t`: the
 * whole action, its start or its end. It stops at the ones beside it. A hold
 * without an end gets one when the user drags its end.
 *
 * Two holds of a hand can start so close to each other that the shortest length
 * doesn't fit between them. The first one then goes on past the start of the
 * second, which ends it anyway.
 */
export function dragArm(
  arms: readonly ArmAction[],
  id: string,
  part: BlockDrag,
  t: number,
): ArmAction[] {
  const action = arms.find((a) => a.id === id);
  if (!action) return [...arms];
  const line = sameLine(arms, action);
  const i = line.indexOf(action);
  const before = line[i - 1];
  const lo = before
    ? before.t + Math.max(before.length ?? 0, MIN_BLOCK_LENGTH) + TIME_STEP
    : 0;
  const hi = line[i + 1] ? line[i + 1]!.t - TIME_STEP : L.time;
  const { length } = action;
  let next: ArmAction;
  if (part === 'end') {
    const end = Math.min(t, hi);
    next = { ...action, length: savedLength(end - action.t) };
  } else if (part === 'start') {
    const end = length === undefined ? hi : action.t + length;
    const last = end - MIN_BLOCK_LENGTH;
    const at = last < lo ? action.t : savedTime(clamp(t, lo, last));
    next = {
      ...action,
      t: at,
      ...(length !== undefined && { length: savedLength(end - at) }),
    };
  } else {
    const last = hi - (length ?? MIN_BLOCK_LENGTH);
    next = { ...action, t: savedTime(clamp(t, lo, Math.max(lo, last))) };
  }
  return arms.map((a) => (a.id === id ? next : a));
}

/** Sets how long an arm action takes. A hold without it has no end. */
export function setArmLength(
  arms: readonly ArmAction[],
  id: string,
  length: number | undefined,
): ArmAction[] {
  const action = arms.find((a) => a.id === id);
  if (!action) return [...arms];
  if (length !== undefined) return dragArm(arms, id, 'end', action.t + length);
  return updateHold(arms, id, endless);
}

/** Whether the hand of an action has no other action of its line over it. */
export const canUseHand = (
  arms: readonly ArmAction[],
  action: ArmAction,
  hand: Hand,
) =>
  sameLine(arms, { ...action, hand }).every(
    (a) =>
      a.id === action.id ||
      a.t + (a.length ?? Infinity) <= action.t ||
      action.t + (action.length ?? Infinity) <= a.t,
  );

/** The props that an actor can pick up at `t`: all that it doesn't hold. */
export const propsToPick = (
  scene: CastScene,
  place: Place,
  holds: readonly Hold[],
  actorId: string,
  t: number,
): string[] => {
  const own = new Set(heldBy(holds, actorId, t).map((h) => h.prop.id));
  return scene.actors
    .filter((a) => place.rigOf(a)?.kind === 'prop' && !own.has(a.id))
    .map((a) => a.id);
};

/** The actors that can take a prop from an actor. */
export const takers = (
  scene: CastScene,
  place: Place,
  actorId: string,
): string[] =>
  scene.actors
    .filter((a) => a.id !== actorId && place.rigOf(a)?.kind === 'jointed')
    .map((a) => a.id);

/** Moves the place where a hold puts its prop. */
export const setPutPlace = (scene: Scene, hold: Hold, to: Pt): Scene =>
  updateArms(scene, hold.holder.id, (arms) =>
    updateHold(arms, hold.action.id, (h) => ({ ...h, to: savedPoint(to) })),
  );

/** Whether the selected arm action is in the scene. */
export const hasArm = (scene: Scene, sel: ArmSelection): boolean =>
  armsOf(scene, sel.actorId).some((a) => a.id === sel.id);
