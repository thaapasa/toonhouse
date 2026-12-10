import { CartoonContent } from '@toonhouse/api';
import { talkActionsToSpans } from '@toonhouse/model';
import { castScene, sceneLength } from '@toonhouse/renderer';
import { describe, expect, it } from 'vitest';

const actor = (actions: object[], more: object = {}) => ({
  id: 'a1',
  asset: { kind: 'character', id: 'sunny/blond-boy' },
  at: { x: 0, y: 0 },
  facing: 1,
  actions,
  ...more,
});

const content = (actors: object[], scene: object = {}) => ({
  version: 1,
  scenes: [{ id: 's1', background: 'sunny/meadow', actors, ...scene }],
});

/** The first actor of the first scene, after the conversion. */
function converted(actions: object[], scene: object = {}) {
  const result = talkActionsToSpans(content([actor(actions)], scene)) as {
    scenes: { actors: { actions: object[]; talks?: object[] }[] }[];
  };
  return result.scenes[0]!.actors[0]!;
}

describe('version 1 to 2', () => {
  it('turns a talk in the middle into idle and a span until the next action', () => {
    const a = converted([
      { id: 'w', t: 4, clip: 'wave' },
      { id: 't', t: 1.5, clip: 'talk', speed: 2 },
    ]);
    expect(a.actions).toEqual([
      { id: 'w', t: 4, clip: 'wave' },
      { id: 't', t: 1.5, clip: 'idle', speed: 2 },
    ]);
    expect(a.talks).toEqual([{ id: 't', t: 1.5, length: 2.5 }]);
  });

  it('lets the last talk go on until the set length of the scene', () => {
    const a = converted([{ id: 't', t: 3, clip: 'talk' }], { length: 10 });
    expect(a.talks).toEqual([{ id: 't', t: 3, length: 7 }]);
  });

  it('lets the last talk go on until the old end of a scene without a length', () => {
    // The tail after the latest start, rounded up to a whole second.
    const a = converted([{ id: 't', t: 9.5, clip: 'talk' }]);
    expect(a.talks).toEqual([{ id: 't', t: 9.5, length: 4.5 }]);
  });

  it('lets a talk in a short scene go on until the minimum length', () => {
    const a = converted([{ id: 't', t: 1, clip: 'talk' }]);
    expect(a.talks).toEqual([{ id: 't', t: 1, length: 9 }]);
  });

  it('lets the last talk go on while other things in the scene go on', () => {
    const other = {
      ...actor([{ id: 'w', t: 12, clip: 'wave' }]),
      id: 'a2',
    };
    const bubble = { id: 'b', t: 3, length: 15, text: 'Hei' };
    const result = talkActionsToSpans(
      content([actor([{ id: 't', t: 1, clip: 'talk' }]), other], {
        bubbles: [bubble],
      }),
    ) as { scenes: { actors: { talks?: object[] }[] }[] };
    // The bubble ends at 18 s, and the scene 4 s after it.
    expect(result.scenes[0]!.actors[0]!.talks).toEqual([
      { id: 't', t: 1, length: 21 },
    ]);
    const camera = content([actor([{ id: 't', t: 1, clip: 'talk' }])], {
      camera: { entries: [{ id: 'c', t: 5, length: 10.5, to: {} }] },
    });
    const fromCamera = talkActionsToSpans(camera) as typeof result;
    expect(fromCamera.scenes[0]!.actors[0]!.talks).toEqual([
      { id: 't', t: 1, length: 19 },
    ]);
  });

  it('keeps the length of an upgraded scene', () => {
    for (const t of [1, 6.3, 20]) {
      const v1 = content([actor([{ id: 't', t, clip: 'talk' }])]);
      const v2 = CartoonContent.parse(talkActionsToSpans(v1));
      const scene = castScene(v2.scenes[0]!, []);
      // The talk span ends where the scene of version 1 ended, and the scene
      // gets no extra seconds after it.
      const v1Length = Math.max(10, Math.ceil(t + 4));
      expect(sceneLength(scene, null, () => 'cutout')).toBe(v1Length);
    }
  });

  it('makes a span for each of two talks in a row', () => {
    const a = converted([
      { id: 't1', t: 1, clip: 'talk' },
      { id: 't2', t: 2.2, clip: 'talk' },
      { id: 'i', t: 5, clip: 'idle' },
    ]);
    expect(a.talks).toEqual([
      { id: 't1', t: 1, length: 1.2 },
      { id: 't2', t: 2.2, length: 2.8 },
    ]);
  });

  it('gives a talk at the time of the next action the shortest length', () => {
    const a = converted([
      { id: 't', t: 2, clip: 'talk' },
      { id: 'w', t: 2, clip: 'wave' },
    ]);
    expect(a.talks).toEqual([{ id: 't', t: 2, length: 0.1 }]);
  });

  it('leaves the actors without talks as they are', () => {
    const other = actor([{ id: 'w', t: 1, clip: 'walk', path: [] }]);
    const result = talkActionsToSpans(content([other]));
    expect(result).toEqual({ ...content([other]), version: 2 });
  });

  it('gives content that the schema accepts', () => {
    const result = talkActionsToSpans(
      content([
        actor([
          { id: 't', t: 0, clip: 'talk' },
          { id: 'w', t: 3, clip: 'wave' },
        ]),
      ]),
    );
    expect(CartoonContent.safeParse(result).error).toBeUndefined();
  });
});
