// Pure edits of the scenes of a cartoon. Each returns a new value and leaves
// the old one as it was, so that undo can keep the old values.
import { CONTENT_LIMITS } from '@toonhouse/api';
import type {
  Action,
  Actor,
  ArmAction,
  CartoonContent,
  Pt,
  Scene,
} from '@toonhouse/model';
import { clamp, minSceneLength, sortedActions } from '@toonhouse/renderer';

import { keepPointKey } from './pointKeys.ts';
import { randomUuid } from './uuid.ts';

// The edits keep the content inside the limits that the server saves.
const L = CONTENT_LIMITS;

/** Two actions closer than this in seconds start at the same time. */
export const SAME_TIME = 1e-6;

export const newId = randomUuid;

/**
 * A random seed for the look of the clouds, the rain, the snow and the
 * stars of a scene.
 */
export const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]!;

export const newScene = (): Scene => ({
  id: newId(),
  background: null,
  actors: [],
  seed: newSeed(),
});

/**
 * Changes the item of `list` with the id. If the item is gone or `fn` returns
 * it as it was, it gives `list` itself. Then the edit leaves no undo step,
 * such as when a typed value is saved to an actor that the user removed.
 */
export function updateById<T extends { id: string }>(
  list: readonly T[],
  id: string,
  fn: (item: T) => T,
): T[] {
  let changed = false;
  const next = list.map((item) => {
    if (item.id !== id) return item;
    const v = fn(item);
    if (v !== item) changed = true;
    return v;
  });
  // The callers don't change the lists that they get.
  return changed ? next : (list as T[]);
}

export function updateScene(
  content: CartoonContent,
  sceneId: string,
  fn: (scene: Scene) => Scene,
): CartoonContent {
  const scenes = updateById(content.scenes, sceneId, fn);
  return scenes === content.scenes ? content : { ...content, scenes };
}

/**
 * Removes a scene. A cartoon in the editor always has a scene, so removing
 * the last one leaves a new empty scene.
 */
export function removeScene(
  content: CartoonContent,
  sceneId: string,
): CartoonContent {
  const scenes = content.scenes.filter((s) => s.id !== sceneId);
  return { ...content, scenes: scenes.length > 0 ? scenes : [newScene()] };
}

export function updateActor(
  scene: Scene,
  actorId: string,
  fn: (actor: Actor) => Actor,
): Scene {
  const actors = updateById(scene.actors, actorId, fn);
  return actors === scene.actors ? scene : { ...scene, actors };
}

/** The actor with its arm actions, without the list if it is empty. */
export function withArms(actor: Actor, arms: ArmAction[]): Actor {
  const out = { ...actor };
  if (arms.length) out.arms = arms;
  else delete out.arms;
  return out;
}

/**
 * Removes an actor, the bubbles attached to it, and the actions of the arms
 * that held it or pointed at it.
 */
export const removeActor = (scene: Scene, actorId: string): Scene => ({
  ...scene,
  actors: scene.actors
    .filter((a) => a.id !== actorId)
    .map((a) => {
      const uses = (x: ArmAction) =>
        (x.type === 'hold' && x.prop === actorId) ||
        (x.type === 'point' &&
          'actor' in x.target &&
          x.target.actor === actorId);
      return a.arms?.some(uses)
        ? withArms(
            a,
            a.arms.filter((x) => !uses(x)),
          )
        : a;
    }),
  ...(scene.bubbles && {
    bubbles: scene.bubbles.filter((b) => b.actorId !== actorId),
  }),
});

/**
 * Starts an action. An action that starts at the same time is replaced, so
 * that an actor never does two things at once.
 */
export const startAction = (
  actions: readonly Action[],
  action: Action,
): Action[] => [
  ...actions.filter((a) => Math.abs(a.t - action.t) > SAME_TIME),
  action,
];

export const updateAction = (
  actions: readonly Action[],
  actionId: string,
  fn: (action: Action) => Action,
): Action[] => updateById(actions, actionId, fn);

export const removeAction = (
  actions: readonly Action[],
  actionId: string,
): Action[] =>
  // Without the action, the edit leaves no undo step.
  actions.some((a) => a.id === actionId)
    ? actions.filter((a) => a.id !== actionId)
    : (actions as Action[]);

/** The actions of an actor. */
export function actionsOf(scene: Scene, actorId: string): Action[] {
  return scene.actors.find((a) => a.id === actorId)?.actions ?? [];
}

/** Changes the actions of an actor. */
export function updateActions(
  scene: Scene,
  actorId: string,
  fn: (actions: readonly Action[]) => Action[],
): Scene {
  return updateActor(scene, actorId, (a) => {
    const actions = fn(a.actions);
    return actions === a.actions ? a : { ...a, actions };
  });
}

/** The shortest time between two actions that the user moves. */
const MIN_GAP = 0.1;
/**
 * A time inside the limits that the server saves, to a ten-thousandth of a
 * second, which keeps the saved data short.
 */
export const savedTime = (t: number) =>
  Math.round(clamp(t, 0, L.time) * 1e4) / 1e4;

/**
 * Moves the start of an action to `t`, between the actions before and after
 * it, so that the actions keep their order. The action before it gets longer
 * or shorter.
 */
export function moveStart(
  actions: readonly Action[],
  actionId: string,
  t: number,
): Action[] {
  const sorted = sortedActions(actions);
  const i = sorted.findIndex((a) => a.id === actionId);
  if (i < 0) return [...actions];
  const lo = i > 0 ? sorted[i - 1]!.t + MIN_GAP : 0;
  const hi = sorted[i + 1] ? sorted[i + 1]!.t - MIN_GAP : Infinity;
  const at = savedTime(clamp(t, lo, hi));
  return updateAction(actions, actionId, (a) => ({ ...a, t: at }));
}

/**
 * Moves a whole action of an actor, so that it starts at `t` and stays as
 * long: its start and the start of the next action move together. It stays
 * between the action before it and the action after the next one, so that
 * the actions keep their order. The last action ends with the scene, which
 * is `sceneEnd` seconds long, so the scene gets longer if needed. Gives the
 * new scene and the new start.
 */
export function moveBlock(
  scene: Scene,
  actorId: string,
  actionId: string,
  t: number,
  sceneEnd: number,
): { scene: Scene; t: number } {
  const sorted = sortedActions(actionsOf(scene, actorId));
  const i = sorted.findIndex((a) => a.id === actionId);
  const action = sorted[i];
  if (!action) return { scene, t };
  const next = sorted[i + 1];
  const after = sorted[i + 2];
  const lo = (i > 0 ? sorted[i - 1]!.t + MIN_GAP : 0) - action.t;
  const hi = next && after ? after.t - MIN_GAP - next.t : Infinity;
  const d = clamp(t - action.t, lo, hi);
  const moved = updateActions(scene, actorId, (actions) =>
    actions.map((a) =>
      a.id === action.id || a.id === next?.id
        ? { ...a, t: savedTime(a.t + d) }
        : a,
    ),
  );
  const end = sceneEnd + d;
  return {
    scene:
      !next && end > sceneEnd ? { ...moved, length: savedTime(end) } : moved,
    t: savedTime(action.t + d),
  };
}

/**
 * Sets the length of a scene, but not shorter than `minSceneLength`, so that
 * every action shows on the timeline.
 */
export const setLength = (scene: Scene, length: number): Scene => ({
  ...scene,
  length: savedTime(Math.max(length, minSceneLength(scene))),
});

/** A point to a tenth of a pixel, which keeps the saved data short. */
export const roundPoint = (p: Pt): Pt => ({
  x: Math.round(p.x * 10) / 10,
  y: Math.round(p.y * 10) / 10,
});

/** A point inside the limits that the server saves, to a tenth of a pixel. */
export const savedPoint = (p: Pt): Pt =>
  roundPoint({
    x: clamp(p.x, -L.coordinate, L.coordinate),
    y: clamp(p.y, -L.coordinate, L.coordinate),
  });

const shift = (p: Pt, d: Pt): Pt => savedPoint({ x: p.x + d.x, y: p.y + d.y });

/**
 * Moves an actor, all of its walks and the places where it puts props down by
 * `d`, so that it stays under the finger at any time of the scene.
 */
export const moveActor = (actor: Actor, d: Pt): Actor => ({
  ...actor,
  at: shift(actor.at, d),
  actions: actor.actions.map((a) =>
    a.path ? { ...a, path: a.path.map((p) => shift(p, d)) } : a,
  ),
  ...(actor.arms && {
    arms: actor.arms.map((a) =>
      a.type === 'hold' && a.to ? { ...a, to: shift(a.to, d) } : a,
    ),
  }),
});

/** The sizes that the size buttons step through. */
export const SIZES = [0.25, 0.35, 0.5, 0.7, 1, 1.4, 2, 2.8, 4] as const;

/** The next size up or down from `scale`. */
export function stepSize(scale: number, step: 1 | -1): number {
  if (step > 0) return SIZES.find((s) => s > scale + 1e-6) ?? scale;
  return SIZES.findLast((s) => s < scale - 1e-6) ?? scale;
}

/** Sets the speed of an action. The normal speed 1 leaves the field out. */
export function setSpeed(action: Action, speed: number): Action {
  const v = Math.round(clamp(speed, L.speed.min, L.speed.max) * 1e4) / 1e4;
  const rest = { ...action };
  delete rest.speed;
  return v === 1 ? rest : { ...rest, speed: v };
}

/** Turns the face to the camera during an action, or back. */
export function setLook(action: Action, camera: boolean): Action {
  const rest = { ...action };
  delete rest.look;
  return camera ? { ...rest, look: 'camera' } : rest;
}

/** Changes the clip of an action. A clip that moves gets a path if it has none. */
export const setClip = (
  action: Action,
  clip: Action['clip'],
  moves: boolean,
): Action => ({
  ...action,
  clip,
  ...(moves && !action.path && { path: [] }),
});

/** Whether a path can have one more point. The server saves only so many. */
export const canAddPoint = (path: readonly Pt[]) => path.length < L.pathPoints;

// The edits of a path give the path itself if nothing changes, so that they
// leave no undo step. The callers don't change the paths that they get.

/** Adds a point, made with `savedPoint`, to the end of a path if it fits. */
export const addPoint = (path: readonly Pt[], point: Pt): Pt[] =>
  canAddPoint(path) ? [...path, point] : (path as Pt[]);

/** Moves point `i` of a path. The point keeps its key, see `pointKey`. */
export function movePoint(path: readonly Pt[], i: number, to: Pt): Pt[] {
  const from = path[i];
  if (!from) return path as Pt[];
  const moved = savedPoint(to);
  keepPointKey(from, moved);
  return path.map((p, j) => (j === i ? moved : p));
}

/**
 * Adds a point to a path halfway between point `i` and the point before it,
 * which is `start` for the first point.
 */
export function insertPoint(path: readonly Pt[], i: number, start: Pt): Pt[] {
  const to = path[i];
  if (!to || !canAddPoint(path)) return path as Pt[];
  const from = i > 0 ? path[i - 1]! : start;
  const mid = roundPoint({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
  return [...path.slice(0, i), mid, ...path.slice(i)];
}

/** Removes point `i` of a path, unless it is the only one. */
export const removePoint = (path: readonly Pt[], i: number): Pt[] =>
  path.length > 1 && path[i] ? path.filter((_, j) => j !== i) : (path as Pt[]);

/** The start of a walk as the target of a merge, see `mergeTarget`. */
export const WALK_START = -1;

/**
 * The neighbor that point `i` of a path merges with if the user drops it at
 * `at`: the index of the point before or after it, or `WALK_START`. Only a
 * neighbor closer than `reach` counts, and the nearest one wins. Null if there
 * is none, or if the point is the only one, because a walk keeps a point.
 */
export function mergeTarget(
  path: readonly Pt[],
  i: number,
  at: Pt,
  start: Pt,
  reach: number,
): number | null {
  if (path.length <= 1) return null;
  let target: number | null = null;
  let nearest = reach;
  for (const j of [i - 1, i + 1]) {
    const p = j === WALK_START ? start : path[j];
    if (!p) continue;
    const d = Math.hypot(p.x - at.x, p.y - at.y);
    if (d > nearest) continue;
    target = j;
    nearest = d;
  }
  return target;
}

/**
 * Removes the action with the id if it is a walk without points, which would
 * walk on the spot. `moves` tells whether a clip walks.
 */
export const removeEmptyWalk = (
  actions: readonly Action[],
  actionId: string,
  moves: (clip: Action['clip']) => boolean,
): Action[] => {
  const action = actions.find((a) => a.id === actionId);
  return action && moves(action.clip) && !action.path?.length
    ? removeAction(actions, actionId)
    : (actions as Action[]);
};

/**
 * Sets where in one loop of its clip an action starts, from 0 to 1. The start
 * of the clip 0 leaves the field out.
 */
export function setClipStart(action: Action, start: number): Action {
  const v = Math.round(clamp(start, 0, 1) * 1e4) / 1e4;
  const rest = { ...action };
  delete rest.clipStart;
  return v === 0 ? rest : { ...rest, clipStart: v };
}
