import type {
  Actor,
  ArmAction,
  Background,
  Rig,
  Scene,
} from '@toonhouse/model';
import { castScene, sceneHolds } from '@toonhouse/renderer';
import { describe, expect, it } from 'vitest';

import testHills from '../../../../assets/fixtures/backgrounds/test-hills/background.json';
import { rigAsset } from '../library/index.ts';
import { actionGroups, currentClip, itemKey } from './actionMenu.ts';
import type { Place } from './armEdit.ts';

const place: Place = {
  bg: testHills as Background,
  rigOf: (a) => rigAsset(a.asset)?.rig as Rig,
};
const actor = (
  id: string,
  asset: string,
  more: Partial<Actor> = {},
): Actor => ({
  id,
  asset: { kind: 'character', id: asset },
  at: { x: 800, y: 900 },
  facing: 1,
  actions: [],
  ...more,
});
const lantern = (id: string) =>
  actor(id, '', { asset: { kind: 'prop', id: 'fantasy/lantern' } });
const hold = (prop: string, hand: 'near' | 'far'): ArmAction => ({
  type: 'hold',
  id: `hold-${prop}`,
  t: 0,
  hand,
  prop,
});

/** The menu of the first actor: the items of each group by their keys. */
function menu(actors: Actor[], t = 1) {
  const scene = castScene({ id: 's', background: 'b', actors } as Scene, []);
  const holds = sceneHolds(scene.actors, place.rigOf);
  const groups = actionGroups(scene, place, holds, scene.actors[0]!, t);
  const items = groups.flatMap((g) => g.items);
  return {
    keys: Object.fromEntries(groups.map((g) => [g.id, g.items.map(itemKey)])),
    on: items.filter((i) => i.on).map(itemKey),
    needs: Object.fromEntries(
      items.filter((i) => i.needs).map((i) => [itemKey(i), i.needs]),
    ),
    clip: currentClip(scene.actors[0]!, place, t),
  };
}

describe('the action menu', () => {
  it('has all groups for a jointed character, with one wave', () => {
    const { keys } = menu([actor('a', 'fantasy/explorer')]);
    expect(keys.moving).toEqual(['walk', 'run', 'jump']);
    expect(keys.body).toContain('kneel');
    expect(
      Object.values(keys)
        .flat()
        .filter((k) => k === 'wave'),
    ).toHaveLength(1);
    expect(keys.hands).toEqual(
      expect.arrayContaining(['wave', 'point', 'raise', 'hip', 'think']),
    );
    expect(keys.face).toEqual(['talk', 'expression', 'look']);
  });

  it('has only what the other kinds can do', () => {
    expect(menu([actor('a', 'sunny/blond-boy')]).keys).toEqual({
      moving: ['walk'],
      body: ['idle', 'wave'],
      face: ['talk', 'expression'],
    });
    expect(menu([actor('a', 'sunny/hen')]).keys.body).toEqual([
      'idle',
      'peck',
      'flap',
    ]);
    expect(menu([actor('a', 'sunny/bunny')]).keys.moving).toEqual(['hop']);
    expect(menu([lantern('a')]).keys).toEqual({ body: ['idle', 'rustle'] });
  });

  it('tells what the dimmed actions need', () => {
    expect(menu([actor('a', 'fantasy/elf')]).needs).toEqual({
      pickUp: 'hands.noProps',
      give: 'hands.needsProp',
      putDown: 'hands.needsProp',
    });
    const arms = [hold('p', 'near')];
    const alone = [actor('a', 'fantasy/elf', { arms }), lantern('p')];
    expect(menu(alone).needs).toEqual({
      pickUp: 'hands.noOtherProps',
      'give hold-p': 'hands.needsTaker',
    });
    expect(menu([...alone, actor('b', 'fantasy/mage')]).needs).toEqual({
      pickUp: 'hands.noOtherProps',
    });
  });

  it('gives and puts down each of two props', () => {
    const arms = [hold('p', 'near'), hold('q', 'far')];
    const { keys } = menu([
      actor('a', 'fantasy/elf', { arms }),
      lantern('p'),
      lantern('q'),
    ]);
    expect(keys.hands).toEqual(
      expect.arrayContaining([
        'give hold-p',
        'give hold-q',
        'putDown hold-p',
        'putDown hold-q',
      ]),
    );
  });

  it('needs a free hand for the hip and the chin', () => {
    const arms = [hold('p', 'near'), hold('q', 'far')];
    const { needs } = menu([
      actor('a', 'fantasy/elf', { arms }),
      lantern('p'),
      lantern('q'),
    ]);
    expect(needs).toMatchObject({
      hip: 'hands.needsFreeHand',
      think: 'hands.needsFreeHand',
    });
    expect(needs).not.toHaveProperty('raise');
    expect(needs).not.toHaveProperty('point');
  });

  it('marks what goes on now', () => {
    const own = actor('a', 'fantasy/knight', {
      actions: [{ id: '1', t: 0, clip: 'sit', look: 'camera' }],
      arms: [{ type: 'wave', id: 'w', t: 0, hand: 'near', length: 3 }],
      talks: [{ id: 't', t: 0.5, length: 1 }],
    });
    expect(menu([own])).toMatchObject({
      on: ['sit', 'wave', 'talk', 'look'],
      clip: 'sit',
    });
    expect(menu([own], 5).on).toEqual(['sit', 'look']);
  });

  it('shows that an actor stands after a clip that plays once', () => {
    const own = actor('a', 'fantasy/knight', {
      actions: [{ id: '1', t: 0, clip: 'jump' }],
    });
    expect(menu([own], 1).clip).toBe('jump');
    expect(menu([own], 3)).toMatchObject({ clip: 'idle', on: ['idle'] });
  });
});
