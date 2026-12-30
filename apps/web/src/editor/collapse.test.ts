import type { Actor, Bubble, Scene } from '@toonhouse/model';
import { describe, expect, it } from 'vitest';

import { hasLanes, withCollapsed } from './collapse.ts';

const actor = (id: string, more: Partial<Actor> = {}): Actor => ({
  id,
  asset: { kind: 'character', id: 'x' },
  at: { x: 0, y: 0 },
  facing: 1,
  actions: [],
  ...more,
});

describe('hasLanes', () => {
  const scene = {
    actors: [
      actor('plain'),
      actor('talks', { talks: [{ id: 't', t: 0, length: 1 }] }),
      actor('feels', { expressions: [{ id: 'e', t: 0, kind: 'happy' }] }),
      actor('empty', { talks: [], expressions: [] }),
      actor('says'),
    ],
    bubbles: [{ id: 'b', actorId: 'says' }, { id: 'free' }] as Bubble[],
  } as Scene;

  it('is true with talk spans, expressions or bubbles of the actor', () => {
    const ids = scene.actors.map((a) => a.id);
    expect(ids.filter((id) => hasLanes(scene, id))).toEqual([
      'talks',
      'feels',
      'says',
    ]);
  });

  it('is false for an actor that is not in the scene', () => {
    expect(hasLanes(scene, 'gone')).toBe(false);
  });
});

describe('withCollapsed', () => {
  it('changes only the given actors', () => {
    const set = new Set(['a', 'other']);
    expect(withCollapsed(set, ['a', 'b'], true)).toEqual(
      new Set(['a', 'b', 'other']),
    );
    expect(withCollapsed(set, ['a', 'b'], false)).toEqual(new Set(['other']));
    expect(set).toEqual(new Set(['a', 'other']));
  });

  it('returns the same set if nothing changes', () => {
    const set = new Set(['a']);
    expect(withCollapsed(set, ['a'], true)).toBe(set);
    expect(withCollapsed(set, ['b'], false)).toBe(set);
  });
});
