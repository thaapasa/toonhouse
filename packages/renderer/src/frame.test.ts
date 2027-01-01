import type {
  Actor,
  Background,
  CutoutRig,
  JointedRig,
  Scene,
} from '@toonhouse/model';
import { describe, expect, it } from 'vitest';

import testHills from '../../../assets/fixtures/backgrounds/test-hills/background.json';
import explorer from '../../../assets/packs/fantasy/characters/explorer/rig.json';
import boy from '../../../assets/packs/sunny/characters/blond-boy/rig.json';
import { actorScaleAt } from './background.ts';
import { cameraBounds } from './camera.ts';
import { type CastScene, castScene } from './cast.ts';
import { clipOf } from './clips/index.ts';
import { actorKind, type Library, sceneFrame, walkPreview } from './frame.ts';
import { pieceRig } from './pieces.ts';

const bg = testHills as Background;
const rig = boy as CutoutRig;

const library: Library = {
  rig: (a) => (a.kind === 'character' && a.id === 'boy' ? rig : undefined),
  background: () => bg,
  actorFont: () => 'bangers',
  backgroundFont: () => 'indie-flower',
};

const actor = (id: string, asset: string, actions: Actor['actions'] = []) =>
  ({
    id,
    asset: { kind: 'character', id: asset },
    at: { x: 800, y: 900 },
    facing: 1,
    overrides: { scale: 1.5 },
    actions,
  }) satisfies Actor;

const bubble = (id: string, actorId?: string) => ({
  id,
  t: 0,
  text: 'Hi',
  width: 400,
  shape: 'speech' as const,
  fontSize: 40,
  color: '#000',
  fill: '#fff',
  border: 'solid' as const,
  borderColor: '#000',
  borderWidth: 4,
  at: { x: 0, y: -400 },
  tail: true,
  ...(actorId && { actorId }),
});

const stored: Scene = {
  id: 's',
  background: 'hills',
  actors: [
    actor('a', 'boy', [{ id: 'w', t: 0, clip: 'wave' }]),
    actor('gone', 'removed'),
  ],
  bubbles: [bubble('attached', 'a'), bubble('free'), bubble('orphan', 'gone')],
};
const scene = castScene(stored, []);

describe('scene frame', () => {
  it('leaves out the actors whose asset the library does not have', () => {
    const frame = sceneFrame(scene, bg, library, 1);
    expect(frame.actors.map((p) => p.actor.id)).toEqual(['a']);
    expect(actorKind(library, scene.actors[1]!.asset)).toBeNull();
    expect(frame.bubbles.map((b) => b.bubble.id)).toEqual(['attached', 'free']);
  });

  it('loops the clip of an action', () => {
    // After the attached bubble, so that the actor doesn't talk.
    const { duration } = clipOf('cutout', 'wave');
    const a = sceneFrame(scene, bg, library, 2.4).actors[0]!;
    const b = sceneFrame(scene, bg, library, 2.4 + duration).actors[0]!;
    expect(b.drawing).toEqual(a.drawing);
  });

  it('makes the actor of an attached bubble talk', () => {
    expect(sceneFrame(scene, bg, library, 1).actors[0]!.face.talking).toBe(
      true,
    );
    expect(sceneFrame(scene, bg, library, 3).actors[0]!.face.talking).toBe(
      false,
    );
  });

  it('sizes the actor and its anchor by the background and the actor', () => {
    const p = sceneFrame(scene, bg, library, 0).actors[0]!;
    const size = actorScaleAt(bg, 900) * 1.5;
    expect(p.anchor.size).toBeCloseTo(size);
    expect(p.anchor.head.y).toBeLessThan(900);
    expect(p.box!.y + p.box!.height).toBeGreaterThan(p.anchor.head.y);
  });

  it('draws the actor in the colors and the size of its cast member', () => {
    const shirt = rig.colorSettings!.find((c) => c.id === 'shirt')!;
    const red = shirt.presets[1]!;
    const cast = [
      {
        id: 'm',
        name: 'Boy',
        asset: { kind: 'character' as const, id: 'boy' },
        settings: { scale: 2, colors: { shirt: red.id } },
      },
    ];
    const a = { ...actor('a', 'boy'), cast: 'm', overrides: {} };
    const p = sceneFrame(
      castScene({ ...stored, actors: [a] }, cast),
      bg,
      library,
      0,
    ).actors[0]!;
    expect(p.drawing!.scale).toBe(2);
    expect(p.colors).toMatchObject(red.colors);
  });

  it('draws each actor with the pieces that it has', () => {
    const mage = {
      ...(explorer as unknown as JointedRig),
      pieceSettings: [
        {
          id: 'head',
          options: [
            { id: 'wise' },
            {
              id: 'classic',
              parts: {
                head: { ...explorer.parts.head, width: 5000 },
              },
            },
          ],
        },
      ],
    };
    const cast = [
      {
        id: 'm',
        name: 'Mage',
        asset: { kind: 'character' as const, id: 'mage' },
        settings: { pieces: { head: 'classic' } },
      },
    ];
    const actors = [
      { ...actor('wise', 'mage'), overrides: {} },
      { ...actor('classic', 'mage'), cast: 'm', overrides: {} },
      {
        ...actor('again', 'mage'),
        cast: 'm',
        overrides: { pieces: { head: 'wise' } },
      },
    ];
    const s = castScene({ ...stored, actors }, cast);
    const lib = { ...library, rig: () => mage };
    const placed = sceneFrame(s, bg, lib, 0).actors;
    const classic = pieceRig(mage, { head: 'classic' });
    expect(placed[0]!.rig).toBe(mage);
    expect(placed[1]!.rig).toBe(classic);
    expect(placed[2]!.rig).toBe(mage);
    expect(placed[1]!.box).not.toEqual(placed[0]!.box);
    expect(placed[2]!.box).toEqual(placed[0]!.box);
  });

  it('previews an actor at a point of its walk as the scene shows it there', () => {
    const walker = {
      ...scene.actors[0]!,
      actions: [
        { id: 'w', t: 1, clip: 'walk' as const, path: [{ x: 1100, y: 700 }] },
      ],
    };
    const s = { ...scene, actors: [walker] };
    const at = (id: string) => walkPreview(s, bg, library, walker, id, 0);
    const preview = at('w')!;
    expect(preview.placed.state.at).toEqual({ x: 1100, y: 700 });
    // At the end of the walk, the actor stands at the point.
    const there = sceneFrame(s, bg, library, 60).actors[0]!;
    expect(preview.placed.anchor.size).toBeCloseTo(there.anchor.size);
    expect(preview.node).toMatchObject({
      transform: [there.anchor.size, 0, 0, there.anchor.size, 1100, 700],
    });
    expect(at('gone')).toBeNull();
    const gone = scene.actors[1]!;
    expect(walkPreview(s, bg, library, gone, 'w', 0)).toBeNull();
  });

  it('takes the bubble fonts from the library', () => {
    const { bubbleContext } = sceneFrame(scene, bg, library, 0);
    expect(bubbleContext.fontOf(scene.bubbles![0]!)).toBe('bangers');
    expect(bubbleContext.fontOf(scene.bubbles![1]!)).toBe('indie-flower');
  });

  it('shows the bubbles at full size while they pop when asked', () => {
    const free = (t: number, pop = true) =>
      sceneFrame(scene, bg, library, t, { pop }).bubbles.find(
        (b) => b.bubble.id === 'free',
      )!.node;
    expect(free(0)).not.toEqual(free(1));
    expect(free(0, false)).toEqual(free(1));
  });

  describe('bubbles under the camera', () => {
    // The camera shows the top left quarter of the background at zoom 2.
    const camera = { x: bg.width / 4, y: bg.height / 4, zoom: 2 };
    const free = { ...bubble('free'), at: { x: 900, y: 300 } };
    const zoomed: CastScene = {
      ...scene,
      bubbles: [free],
      camera: { start: camera, entries: [] },
    };
    const boxOf = (s: CastScene, ground = false) =>
      sceneFrame(s, bg, library, 1, { ground }).bubbles[0]!.box;

    it('keeps its size in the picture and stays inside it', () => {
      const box = boxOf(zoomed);
      const whole = boxOf({ ...zoomed, camera: { entries: [] } });
      expect(box.width).toBeCloseTo(whole.width);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(bg.width);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(bg.height);
    });

    it('shows on the ground layer inside the camera box, smaller', () => {
      const box = boxOf(zoomed, true);
      const view = cameraBounds(bg, camera);
      expect(box.width).toBeCloseTo(boxOf(zoomed).width / 2);
      expect(box.x).toBeGreaterThanOrEqual(view.x);
      expect(box.x + box.width).toBeLessThanOrEqual(view.x + view.width);
    });
  });
});
