import { CONTENT_LIMITS } from '@toonhouse/api';
import {
  type Action,
  type Actor,
  CARTOON_VERSION,
  type CartoonContent,
  type Scene,
} from '@toonhouse/model';
import { describe, expect, it } from 'vitest';

import { applyEdit, dropRun, newHistory } from './history.ts';
import { pointIndex, pointKey } from './pointKeys.ts';
import {
  actionsOf,
  addPoint,
  insertPoint,
  mergeTarget,
  moveActor,
  moveBlock,
  movePoint,
  moveStart,
  newScene,
  removeAction,
  removeEmptyWalk,
  removePoint,
  removeScene,
  savedPoint,
  setClip,
  setLength,
  setLook,
  setSpeed,
  startAction,
  stepSize,
  updateActions,
  updateScene,
  WALK_START,
} from './sceneEdit.ts';

const wave = (id: string, t: number): Action => ({ id, t, clip: 'wave' });

describe('actions', () => {
  it('replaces the action that starts at the same time', () => {
    const actions = startAction([wave('a', 1), wave('b', 2)], {
      id: 'c',
      t: 2,
      clip: 'idle',
    });
    expect(actions.map((a) => a.id)).toEqual(['a', 'c']);
  });

  it('moves the start of an action, between its neighbours', () => {
    const actions = [wave('a', 1), wave('b', 2), wave('c', 4)];
    expect(moveStart(actions, 'b', 3)).toEqual([
      wave('a', 1),
      wave('b', 3),
      wave('c', 4),
    ]);
    expect(moveStart(actions, 'b', 0)[1]).toEqual(wave('b', 1.1));
    expect(moveStart(actions, 'b', 9)[1]).toEqual(wave('b', 3.9));
    expect(moveStart(actions, 'a', -3)[0]).toEqual(wave('a', 0));
  });
});

describe('moving a whole action', () => {
  const scene = (actions: Action[], length?: number): Scene => ({
    id: 's',
    background: 'park',
    actors: [
      {
        id: 'x',
        asset: { kind: 'character', id: 'boy' },
        at: { x: 0, y: 0 },
        facing: 1,
        actions,
      },
    ],
    ...(length !== undefined && { length }),
  });
  const starts = (s: Scene) => actionsOf(s, 'x').map((a) => a.t);

  it('moves its start and its end together', () => {
    const s = scene([wave('a', 1), wave('b', 2), wave('c', 4), wave('d', 6)]);
    const moved = moveBlock(s, 'x', 'b', 2.5, 10);
    expect(moved.t).toBe(2.5);
    expect(starts(moved.scene)).toEqual([1, 2.5, 4.5, 6]);
  });

  it('keeps the actions in their order', () => {
    const s = scene([wave('a', 1), wave('b', 2), wave('c', 4), wave('d', 6)]);
    expect(starts(moveBlock(s, 'x', 'b', 0, 10).scene)).toEqual([
      1, 1.1, 3.1, 6,
    ]);
    expect(starts(moveBlock(s, 'x', 'b', 5, 10).scene)).toEqual([
      1, 3.9, 5.9, 6,
    ]);
  });

  it('makes the scene longer to keep the last action as long', () => {
    const s = scene([wave('a', 1), wave('b', 2)]);
    const later = moveBlock(s, 'x', 'b', 5, 10).scene;
    expect(starts(later)).toEqual([1, 5]);
    expect(later.length).toBe(13);
    expect(moveBlock(s, 'x', 'b', 1.5, 10).scene.length).toBeUndefined();
  });
});

describe('scene length', () => {
  it('ends the scene after its last action starts', () => {
    const s: Scene = {
      id: 's',
      background: 'park',
      actors: [],
      camera: { entries: [{ id: 'a', t: 5, to: { x: 0, y: 0, zoom: 1 } }] },
    };
    expect(setLength(s, 8).length).toBe(8);
    expect(setLength(s, 2).length).toBe(5.1);
  });
});

describe('actors', () => {
  it('moves the walks of an actor with it', () => {
    const actor: Actor = {
      id: 'x',
      asset: { kind: 'character', id: 'boy' },
      at: { x: 10, y: 20 },
      facing: 1,
      actions: [
        { id: 'w', t: 0, clip: 'walk', path: [{ x: 100, y: 20 }] },
        wave('a', 3),
      ],
    };
    const moved = moveActor(actor, { x: 5, y: -5 });
    expect(moved.at).toEqual({ x: 15, y: 15 });
    expect(moved.actions[0]!.path).toEqual([{ x: 105, y: 15 }]);
    expect(moved.actions[1]).toEqual(wave('a', 3));
  });

  it('steps the size up and down, and stops at the ends', () => {
    expect(stepSize(1, 1)).toBe(1.4);
    expect(stepSize(1, -1)).toBe(0.7);
    expect(stepSize(0.8, -1)).toBe(0.7);
    expect(stepSize(4, 1)).toBe(4);
  });
});

describe('scenes', () => {
  it('removes a scene and keeps the others in order', () => {
    const [a, b, c] = [newScene(), newScene(), newScene()];
    const content = removeScene(
      { version: CARTOON_VERSION, scenes: [a, b, c] },
      b.id,
    );
    expect(content.scenes).toEqual([a, c]);
  });

  it('leaves a new empty scene when the last one goes', () => {
    const a = newScene();
    const content = removeScene(
      { version: CARTOON_VERSION, scenes: [a] },
      a.id,
    );
    expect(content.scenes).toHaveLength(1);
    expect(content.scenes[0]!.id).not.toBe(a.id);
    expect(content.scenes[0]!.actors).toEqual([]);
  });
});

describe('properties', () => {
  const action: Action = { id: 'a', t: 1, clip: 'walk', path: [] };

  it('leaves the speed out when it is the normal speed', () => {
    expect(setSpeed(action, 1.5).speed).toBe(1.5);
    expect('speed' in setSpeed({ ...action, speed: 2 }, 1)).toBe(false);
  });

  it('leaves the look out when the face looks forward', () => {
    expect(setLook(action, true).look).toBe('camera');
    expect(setLook(setLook(action, true), false)).toEqual(action);
  });

  it('gives a path to an action whose new clip moves', () => {
    const wave: Action = { id: 'w', t: 0, clip: 'wave' };
    expect(setClip(wave, 'walk', true).path).toEqual([]);
    expect(setClip(wave, 'idle', false).path).toBeUndefined();
    const walk = { ...action, path: [{ x: 1, y: 2 }] };
    expect(setClip(walk, 'walk', true).path).toEqual([{ x: 1, y: 2 }]);
  });

  it('adds a point halfway to the point before', () => {
    const start = { x: 0, y: 0 };
    const path = [
      { x: 10, y: 0 },
      { x: 10, y: 20 },
    ];
    expect(insertPoint(path, 0, start)[0]).toEqual({ x: 5, y: 0 });
    expect(insertPoint(path, 1, start)).toEqual([
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 10, y: 20 },
    ]);
    expect(removePoint(path, 0)).toEqual([{ x: 10, y: 20 }]);
  });

  it('keeps a point inside the limits of the server', () => {
    expect(savedPoint({ x: -1e9, y: 3.14159 })).toEqual({ x: -100000, y: 3.1 });
  });
});

describe('the path of a walk', () => {
  const start = { x: 0, y: 0 };
  const path = [
    { x: 100, y: 0 },
    { x: 200, y: 0 },
    { x: 100, y: 5 },
  ];

  it('gets new points at its end until it is full', () => {
    const p = { x: 1, y: 2 };
    expect(addPoint(path, p)).toEqual([...path, p]);
    const full = Array.from({ length: CONTENT_LIMITS.pathPoints }, () => p);
    expect(addPoint(full, p)).toBe(full);
  });

  it('keeps its last point', () => {
    const one = [{ x: 1, y: 2 }];
    expect(removePoint(one, 0)).toBe(one);
  });

  it('keeps the key of a point when it moves or another one goes', () => {
    const key = pointKey(path[1]!);
    const moved = movePoint(path, 1, { x: 210.04, y: 9 });
    expect(moved[1]).toEqual({ x: 210, y: 9 });
    expect(pointIndex(moved, key)).toBe(1);
    expect(pointIndex(removePoint(moved, 0), key)).toBe(0);
    expect(pointIndex(removePoint(moved, 1), key)).toBe(-1);
    // An undo brings back the old path.
    expect(pointIndex(path, key)).toBe(1);
  });

  it('merges a point only with a neighbor in reach', () => {
    const merge = (i: number, x: number, y: number) =>
      mergeTarget(path, i, { x, y }, start, 16);
    expect(merge(1, 110, 0)).toBe(0);
    expect(merge(1, 110, 5)).toBe(2);
    expect(merge(1, 120, 0)).toBeNull();
    // Point 2 is at the same place as point 0, but not next to it.
    expect(merge(0, 100, 5)).toBeNull();
    expect(merge(2, 100, 0)).toBeNull();
    expect(merge(2, 195, 0)).toBe(1);
  });

  it('merges the first point with the start of the walk', () => {
    expect(mergeTarget(path, 0, { x: 5, y: 0 }, start, 16)).toBe(WALK_START);
    expect(mergeTarget(path, 1, { x: 5, y: 0 }, start, 16)).toBeNull();
    expect(mergeTarget([path[0]!], 0, { x: 5, y: 0 }, start, 16)).toBeNull();
  });
});

describe('a walk without points', () => {
  const moves = (clip: string) => clip === 'walk';

  it('goes away when the user leaves it', () => {
    const empty: Action = { id: 'w', t: 1, clip: 'walk', path: [] };
    const actions = [wave('a', 0), empty];
    expect(removeEmptyWalk(actions, 'w', moves)).toEqual([wave('a', 0)]);
  });

  it('gives back the action that it replaced or was made from', () => {
    const before = [{ ...wave('a', 1), speed: 2 }];
    const empty: Action = { id: 'w', t: 1, clip: 'walk', path: [] };
    const makeWalk = [
      (a: Action[]) => startAction(a, empty),
      (a: Action[]) => a.map((x) => setClip(x, 'walk', true)),
    ];
    for (const make of makeWalk) {
      const run = {};
      const h = applyEdit(newHistory(before), make, run, 100);
      const { id } = h.present[0]!;
      const left = dropRun(h, run, (a) => removeEmptyWalk(a, id, moves), 100);
      expect(left.present).toBe(before);
      expect(left.past).toEqual([]);
    }
  });

  it('is the only action that goes', () => {
    const walk: Action = {
      id: 'w',
      t: 1,
      clip: 'walk',
      path: [{ x: 1, y: 2 }],
    };
    const actions = [wave('a', 0), walk];
    expect(removeEmptyWalk(actions, 'w', moves)).toBe(actions);
    expect(removeEmptyWalk(actions, 'a', moves)).toBe(actions);
    expect(removeEmptyWalk(actions, 'gone', moves)).toBe(actions);
    expect(removeAction(actions, 'gone')).toBe(actions);
  });
});

describe('updateScene', () => {
  it('gives the same content when the target is gone', () => {
    const content: CartoonContent = {
      version: CARTOON_VERSION,
      scenes: [newScene()],
    };
    const scene = content.scenes[0]!;
    const edit = (actorId: string) =>
      updateScene(content, scene.id, (s) =>
        updateActions(s, actorId, (list) => list.map((a) => a)),
      );
    expect(updateScene(content, 'gone', (s) => ({ ...s }))).toBe(content);
    expect(edit('gone')).toBe(content);
  });
});
