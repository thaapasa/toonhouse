// The edits of the arms of the actors: picking up, giving and putting down
// props, and waving. An arm action runs beside the actions of the body.
import { CONTENT_LIMITS } from '@toonhouse/api';
import type {
  Action,
  ActorAsset,
  ArmAction,
  Background,
  Hand,
  HoldAction,
  JointedRig,
  Pt,
  Rig,
  Scene,
  WaveAction,
} from '@toonhouse/model';
import {
  actorScaleAt,
  actorStateAt,
  type CastActor,
  type CastScene,
  clamp,
  type Hold,
  holdsAt,
  REACH_TIME,
  reachOf,
  sceneHolds,
  walkTime,
} from '@toonhouse/renderer';

import {
  type BlockDrag,
  MIN_BLOCK_LENGTH,
  newBlockLength,
  TIME_STEP,
} from './blockEdit.ts';
import {
  savedPoint,
  savedTime,
  startAction,
  updateActions,
  updateActor,
  withArms,
} from './sceneEdit.ts';

const L = CONTENT_LIMITS;

/** What the user has selected in the hand lane of an actor. */
export interface ArmSelection {
  actorId: string;
  id: string;
}

/** What a tap on the stage does while the user works on the hands. */
export type HandMode = 'menu' | 'pick' | 'give';

/** What the edits need of the library and the background. */
export interface Place {
  bg: Background;
  rigOf(asset: ActorAsset): Rig | undefined;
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

/** A hand that holds nothing at `t`, the near one first. */
function freeHand(holds: readonly Hold[], actorId: string, t: number): Hand {
  const busy = heldBy(holds, actorId, t).map((h) => h.action.hand);
  return busy.includes('near') && !busy.includes('far') ? 'far' : 'near';
}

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
  const rig = place.rigOf(actor.asset) as JointedRig;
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

/** Adds the walk at `t`, if any. Gives when the actor gets there too. */
function withWalk(
  scene: Scene,
  actor: CastActor,
  place: Place,
  t: number,
  id: string,
  walk: { path: Pt[] } | null,
): { scene: Scene; t: number } {
  if (!walk) return { scene, t };
  const action: Action = { id, t, clip: 'walk', path: walk.path };
  const actions = startAction(actor.actions, action);
  const time = walkTime({ ...actor, actions }, 'jointed', place.bg, action);
  return {
    scene: updateActions(scene, actor.id, (a) => startAction(a, action)),
    t: savedTime(t + (time ?? 0)),
  };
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
  const at = holdsAt(holds, place.rigOf, place.bg, t);
  const hand = freeHand(holds, actorId, t);
  const from = at.of(propId);
  if (from && from.holder.id !== actorId)
    return giveTo(scene, place, from, actorId, t, newId);
  const ids = { walk: newId(), hold: newId() };
  let walk: ReturnType<typeof walkTo> = null;
  if (t > 0 && !from) {
    const spot = at.rest(prop).at;
    const rig = place.rigOf(actor.asset) as JointedRig;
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
  const start = withWalk(scene, actor, place, t, ids.walk, walk).t;
  const hold: HoldAction = {
    id: ids.hold,
    t: start,
    hand,
    type: 'hold',
    prop: propId,
  };
  return {
    edit: (s) =>
      updateArms(
        withWalk(s, actor, place, t, ids.walk, walk).scene,
        actorId,
        (arms) => [...arms, hold],
      ),
    selection: { actorId, id: hold.id },
    t: start > 0 ? start + REACH_TIME : 0,
  };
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
  const rig = place.rigOf(giver.asset) as JointedRig;
  const size = actorScaleAt(place.bg, there.y) * giver.settings.scale;
  const level = Math.abs(here.y - there.y) < 0.25 * reachOf(rig).leg * size;
  const walk = walkTo(giver, place, t, {
    x: there.x,
    y: level ? null : there.y,
    apart: 1.8,
  });
  const start = withWalk(scene, giver, place, t, ids.walk, walk).t;
  const hold: HoldAction = {
    id: ids.hold,
    // At 0 the taker would have it from the start.
    t: Math.max(start, TIME_STEP),
    hand: freeHand(sceneHolds(scene.actors, place.rigOf), takerId, start),
    type: 'hold',
    prop: from.prop.id,
  };
  // The taker turns to the giver, unless it is on its way somewhere.
  const end = walk?.to ?? here;
  const state = actorStateAt(taker, 'jointed', place.bg, start);
  const side = end.x > state.at.x ? 1 : -1;
  const turn =
    state.facing !== side && state.clip === 'idle'
      ? { path: [savedPoint({ x: state.at.x + 2 * side, y: state.at.y })] }
      : null;
  return {
    edit: (s) => {
      const walked = withWalk(s, giver, place, t, ids.walk, walk).scene;
      const turned = withWalk(walked, taker, place, start, ids.turn, turn);
      return updateArms(turned.scene, takerId, (arms) => [...arms, hold]);
    },
    selection: { actorId: takerId, id: hold.id },
    t: hold.t + REACH_TIME,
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
    const length = savedTime(
      clamp(t - h.t + REACH_TIME, L.armLength.min, L.armLength.max),
    );
    end = h.t + length;
    return { ...h, length };
  });
  return { arms: next, t: end };
}

/** The arm actions of the same hand and type, which don't overlap. */
const sameLine = (arms: readonly ArmAction[], action: ArmAction) =>
  arms
    .filter((a) => a.hand === action.hand && a.type === action.type)
    .sort((a, b) => a.t - b.t);

/**
 * A new wave at `t` with a hand that is free, or with the near hand if both
 * hold something. Null if that hand waves already.
 */
export function newWave(
  arms: readonly ArmAction[],
  holds: readonly Hold[],
  actorId: string,
  id: string,
  t: number,
): WaveAction | null {
  const at = savedTime(Math.min(t, lastStart));
  const hand = freeHand(holds, actorId, at);
  const waves = arms.filter(
    (a): a is WaveAction => a.type === 'wave' && a.hand === hand,
  );
  const length = newBlockLength(waves, at);
  return length === null ? null : { id, t: at, hand, type: 'wave', length };
}

/**
 * The arm actions after the user drags a part of the action `id` to `t`: the
 * whole action, its start or its end. It stops at the ones beside it. A hold
 * without an end gets one when the user drags its end.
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
    const end = clamp(t, action.t + MIN_BLOCK_LENGTH, hi);
    next = { ...action, length: savedTime(end - action.t) };
  } else if (part === 'start') {
    const end = length === undefined ? hi : action.t + length;
    const at = savedTime(clamp(t, lo, Math.max(lo, end - MIN_BLOCK_LENGTH)));
    next = {
      ...action,
      t: at,
      ...(length !== undefined && { length: savedTime(end - at) }),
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
  return updateHold(arms, id, (h) => {
    const rest = { ...h };
    delete rest.length;
    return rest;
  });
}

/** Whether the hand of an action has no other action of the type over it. */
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
    .filter((a) => place.rigOf(a.asset)?.kind === 'prop' && !own.has(a.id))
    .map((a) => a.id);
};

/** The actors that can take a prop from an actor. */
export const takers = (
  scene: CastScene,
  place: Place,
  actorId: string,
): string[] =>
  scene.actors
    .filter((a) => a.id !== actorId && place.rigOf(a.asset)?.kind === 'jointed')
    .map((a) => a.id);

/** Moves the place where a hold puts its prop. */
export const setPutPlace = (scene: Scene, hold: Hold, to: Pt): Scene =>
  updateArms(scene, hold.holder.id, (arms) =>
    updateHold(arms, hold.action.id, (h) => ({ ...h, to: savedPoint(to) })),
  );

/** Whether the selected arm action is in the scene. */
export const hasArm = (scene: Scene, sel: ArmSelection): boolean =>
  armsOf(scene, sel.actorId).some((a) => a.id === sel.id);
