import { CONTENT_LIMITS } from '@toonhouse/api';
import type {
  Action,
  Actor,
  ArmAction,
  Background,
  PointTarget,
  Rig,
  Scene,
} from '@toonhouse/model';
import { actorStateAt, castScene, sceneHolds } from '@toonhouse/renderer';
import { describe, expect, it } from 'vitest';

import testHills from '../../../../assets/fixtures/backgrounds/test-hills/background.json';
import explorer from '../../../../assets/packs/fantasy/characters/explorer/rig.json';
import lantern from '../../../../assets/packs/fantasy/props/lantern/rig.json';
import {
  armsOf,
  canUseHand,
  dragArm,
  giveTo,
  type HandAction,
  newHandAction,
  pickUp,
  type Place,
  putDown,
  setArmLength,
  setPutPlace,
  setTarget,
} from './armEdit.ts';
import { moveActor, removeActor } from './sceneEdit.ts';

const place: Place = {
  bg: testHills as Background,
  rigOf: (a) =>
    (a.asset.kind === 'prop' ? lantern : explorer) as unknown as Rig,
};
const actor = (id: string, x: number, more: Partial<Actor> = {}): Actor => ({
  id,
  asset: { kind: 'character', id: 'explorer' },
  at: { x, y: 900 },
  facing: 1,
  actions: [],
  ...more,
});
const prop = (id: string, x: number): Actor => ({
  ...actor(id, x),
  asset: { kind: 'prop', id: 'lantern' },
});
const scene = (...actors: Actor[]): Scene => ({
  id: 's',
  background: 'b',
  actors,
});
const cast = (s: Scene) => castScene(s, []);
const holds = (s: Scene) => sceneHolds(cast(s).actors, place.rigOf);
const ids = () => {
  let n = 0;
  return () => `n${n++}`;
};
const hold = (id: string, t: number, length?: number): ArmAction => ({
  type: 'hold',
  id,
  t,
  hand: 'near',
  prop: 'p',
  ...(length !== undefined && { length }),
});
const act = (id: string, t: number, more: Partial<Action> = {}): Action => ({
  id,
  t,
  clip: 'dance',
  ...more,
});
const stateAt = (s: Scene, i: number, t: number) =>
  actorStateAt(cast(s).actors[i]!, 'jointed', place.bg, t);
const pick = (s: Scene, propId: string, t: number, id: string) =>
  pickUp(cast(s), place, 'a', propId, t, () => `${id}${count++}`)!.edit(s);
let count = 0;
const times = (s: Scene, i = 0) =>
  s.actors[i]!.actions.toSorted((a, b) => a.t - b.t).map((a) => a.id);

describe('picking up', () => {
  it('starts at the playhead if the prop is in reach', () => {
    const s = scene(actor('a', 800), prop('p', 860));
    const next = pickUp(cast(s), place, 'a', 'p', 2, ids())!.edit(s);
    expect(next.actors[0]!.actions).toEqual([]);
    expect(armsOf(next, 'a')).toMatchObject([
      { type: 'hold', t: 2, prop: 'p', hand: 'near' },
    ]);
  });

  it.each([200, 1500])('walks to a prop at %i first', (x) => {
    const s = scene(actor('a', 800), prop('p', x));
    const next = pickUp(cast(s), place, 'a', 'p', 2, ids())!.edit(s);
    const [walk] = next.actors[0]!.actions;
    const [arm] = armsOf(next, 'a');
    expect(walk).toMatchObject({ t: 2, clip: 'walk' });
    expect(arm!.t).toBeGreaterThan(2);
    const there = actorStateAt(
      cast(next).actors[0]!,
      'jointed',
      place.bg,
      arm!.t,
    );
    expect(there.facing).toBe(x < 800 ? -1 : 1);
    expect(Math.abs(there.at.x - x)).toBeLessThan(150);
    expect(Math.sign(x - there.at.x)).toBe(there.facing);
  });

  it('turns to a prop right behind', () => {
    const s = scene(actor('a', 800), prop('p', 760));
    const next = pickUp(cast(s), place, 'a', 'p', 2, ids())!.edit(s);
    const there = actorStateAt(cast(next).actors[0]!, 'jointed', place.bg, 6);
    expect(there.facing).toBe(-1);
    expect(there.at.x).toBeGreaterThan(780);
  });

  it('has the prop from the start at time 0, without a walk', () => {
    const s = scene(actor('a', 800), prop('p', 1800));
    const taken = pickUp(cast(s), place, 'a', 'p', 0, ids())!;
    const next = taken.edit(s);
    expect(taken.t).toBe(0);
    expect(next.actors[0]!.actions).toEqual([]);
    expect(holds(next)[0]!.grab).toBe(0);
  });

  it('takes the second prop with the other hand', () => {
    const s = scene(
      actor('a', 800, { arms: [hold('h', 0)] }),
      prop('p', 800),
      prop('q', 860),
    );
    const next = pickUp(cast(s), place, 'a', 'q', 2, ids())!.edit(s);
    expect(armsOf(next, 'a')[1]!.hand).toBe('far');
  });

  it('takes a prop with the hand that is free after the walk', () => {
    const far = scene(actor('a', 400), prop('p', 1600), prop('q', 1650));
    for (const [first, second] of [
      ['p', 'q'],
      ['q', 'p'],
    ] as const) {
      const next = pick(pick(far, first, 2, 'x'), second, 2, 'y');
      const [one, two] = armsOf(next, 'a');
      expect(one!.hand).not.toBe(two!.hand);
      expect(holds(next).map((h) => h.end)).toEqual([Infinity, Infinity]);
    }
  });

  it('moves the later actions to after the walk, in the same order', () => {
    const s = scene(
      actor('a', 300, {
        actions: [act('old', 0), act('d', 4), act('e', 5), act('z', 60)],
      }),
      prop('p', 1200),
    );
    const next = pick(s, 'p', 2, 'w');
    const { grab } = holds(next)[0]!;
    const byId = new Map(next.actors[0]!.actions.map((a) => [a.id, a.t]));
    expect(times(next)).toEqual([
      'old',
      expect.stringMatching(/^w/),
      'd',
      'e',
      'z',
    ]);
    expect(byId.get('d')).toBeCloseTo(grab, 3);
    expect(byId.get('e')! - byId.get('d')!).toBeCloseTo(1, 3);
    // The hand is at the prop when it takes it.
    expect(Math.abs(stateAt(next, 0, grab).at.x - 1200)).toBeLessThan(150);
  });

  it('leaves the later actions if the walk ends before them', () => {
    const s = scene(
      actor('a', 800, { actions: [act('z', 60)] }),
      prop('p', 1200),
    );
    expect(pick(s, 'p', 2, 'w').actors[0]!.actions[0]!.t).toBe(60);
  });

  it('keeps an action at the playhead', () => {
    const s = scene(
      actor('a', 800, { actions: [act('d', 2)] }),
      prop('p', 1200),
    );
    expect(times(pick(s, 'p', 2, 'w'))).toHaveLength(2);
  });

  it('moves a later pickup with its walk', () => {
    const s = scene(actor('a', 400), prop('p', 1600), prop('q', 900));
    const next = pick(pick(s, 'p', 4, 'x'), 'q', 2, 'y');
    for (const h of holds(next))
      expect(
        Math.abs(stateAt(next, 0, h.grab).at.x - h.prop.at.x),
      ).toBeLessThan(150);
    expect(holds(next).map((h) => h.prop.id)).toEqual(['q', 'p']);
  });

  it('makes a scene with a set length longer if the actions move', () => {
    const s = {
      ...scene(actor('a', 300, { actions: [act('d', 4)] }), prop('p', 1200)),
      length: 5,
    };
    const next = pick(s, 'p', 2, 'w');
    const moved = next.actors[0]!.actions.find((a) => a.id === 'd')!.t - 4;
    expect(next.length).toBeCloseTo(5 + moved, 3);
  });
});

describe('giving', () => {
  it('keeps the prop in the hand until the taker has it', () => {
    const s = scene(
      actor('a', 400, { arms: [hold('h', 0, 5.8)] }),
      actor('b', 1200),
      prop('p', 0),
    );
    const next = giveTo(cast(s), place, holds(s)[0]!, 'b', 3, ids())!.edit(s);
    const [first, second] = holds(next);
    expect(second!.grab).toBeGreaterThan(5.8);
    expect(first).toMatchObject({ given: true, end: second!.grab });
  });

  it('moves the later actions of the giver', () => {
    const s = scene(
      actor('a', 400, { arms: [hold('h', 0)], actions: [act('d', 4)] }),
      actor('b', 1200),
      prop('p', 0),
    );
    const next = giveTo(cast(s), place, holds(s)[0]!, 'b', 2, ids())!.edit(s);
    expect(next.actors[0]!.actions.find((a) => a.id === 'd')!.t).toBeCloseTo(
      holds(next)[1]!.grab,
      3,
    );
  });

  it('keeps a prop from the start, also with an action at the start', () => {
    const arms = [hold('h', 0)];
    const s = scene(
      actor('a', 200, { arms, actions: [act('d', 0)] }),
      actor('b', 1200),
      prop('p', 200),
    );
    const next = giveTo(cast(s), place, holds(s)[0]!, 'b', 0, ids())!.edit(s);
    expect(armsOf(next, 'a')[0]!.t).toBe(0);
  });

  it('ends the hold of the giver when the taker has the prop', () => {
    const s = scene(
      actor('a', 400, { arms: [hold('h', 0)] }),
      actor('b', 1200),
      prop('p', 0),
    );
    const next = giveTo(cast(s), place, holds(s)[0]!, 'b', 2, ids())!.edit(s);
    const [first, second] = holds(next);
    expect(first).toMatchObject({ given: true, end: second!.grab });
    expect(second!.holder.id).toBe('b');
    const at = (i: number) =>
      actorStateAt(cast(next).actors[i]!, 'jointed', place.bg, second!.grab);
    expect(at(1).at.x - at(0).at.x).toBeLessThan(260);
    expect([at(0).facing, at(1).facing]).toEqual([1, -1]);
  });
});

describe('arm actions', () => {
  it('put the prop down from the playhead on', () => {
    const down = putDown([hold('h', 1)], 'h', 4);
    expect(down.arms[0]!.length).toBeCloseTo(3.8);
    expect(down.t).toBeCloseTo(4.8);
  });

  const add = (s: Scene, what: HandAction, t: number) =>
    newHandAction(armsOf(s, 'a'), holds(s), 'a', 'w', t, what);
  const hip: HandAction = { type: 'gesture', gesture: 'hip' };
  const raise: HandAction = { type: 'gesture', gesture: 'raise' };
  const point: HandAction = { type: 'point', target: { actor: 'b' } };

  it('go to a hand that is free, the near one first', () => {
    const s = scene(actor('a', 0));
    for (const what of [{ type: 'wave' } as const, hip, raise, point])
      expect(add(s, what, 1)).toEqual({
        action: { ...what, id: 'w', hand: 'near', t: 1, length: 2 },
      });
    const held = scene(actor('a', 0, { arms: [hold('h', 0)] }), prop('p', 0));
    expect(add(held, hip, 1)).toMatchObject({ action: { hand: 'far' } });
  });

  it('do not overlap in a hand', () => {
    const wave: ArmAction = {
      type: 'wave',
      id: 'v',
      t: 1,
      hand: 'near',
      length: 2,
    };
    const one = actor('a', 0, { arms: [wave] });
    expect(add(scene(one), hip, 2)).toMatchObject({ action: { hand: 'far' } });
    expect(add(scene(one), hip, 0)).toMatchObject({
      action: { hand: 'near', length: 1 },
    });
    const both = actor('a', 0, {
      arms: [wave, { ...wave, id: 'x', hand: 'far' }],
    });
    expect(add(scene(both), point, 2)).toEqual({ needs: 'hands.noRoom' });
    const arms: ArmAction[] = [wave, { ...wave, ...hip, id: 'g', t: 4 }];
    expect(dragArm(arms, 'g', 'block', 0)[1]!.t).toBeCloseTo(3, 3);
  });

  it('point at another target with the same arm', () => {
    const arms: ArmAction[] = [
      { ...point, id: 'o', t: 1, hand: 'near', length: 2 } as ArmAction,
      hold('h', 0),
    ];
    const at = { at: { x: 5, y: 6 } };
    expect(setTarget(arms, 'o', at)).toEqual([
      { ...arms[0], target: at },
      arms[1],
    ]);
  });

  it('raise, wave and point with a prop, but need a free hand for the rest', () => {
    const arms = [hold('h', 0), { ...hold('k', 0), hand: 'far', prop: 'q' }];
    const s = scene(
      actor('a', 0, { arms: arms as ArmAction[] }),
      prop('p', 0),
      prop('q', 0),
    );
    expect(add(s, hip, 1)).toEqual({ needs: 'hands.needsFreeHand' });
    expect(add(s, raise, 1)).toMatchObject({ action: { hand: 'near' } });
    expect(add(s, point, 1)).toMatchObject({ action: { hand: 'near' } });
  });

  it('stop at the ones beside them when the user drags them', () => {
    const arms = [hold('h', 1, 2), hold('k', 5)];
    expect(dragArm(arms, 'h', 'block', 9)[0]!.t).toBeCloseTo(3, 3);
    expect(dragArm(arms, 'h', 'end', 9)[0]!.length).toBeCloseTo(4, 3);
    expect(dragArm(arms, 'k', 'block', 0)[1]!.t).toBeCloseTo(3, 3);
    expect(dragArm(arms, 'h', 'start', 2)[0]).toMatchObject({
      t: 2,
      length: 1,
    });
  });

  it('never get shorter than the server saves', () => {
    const { min } = CONTENT_LIMITS.armLength;
    const arms = [hold('h', 0), hold('k', 0), hold('l', 0.05, 0.1)];
    const parts = ['block', 'start', 'end'] as const;
    const edited = [
      ...arms.map((a) => setArmLength(arms, a.id, 0)),
      ...arms.map((a) => putDown(arms, a.id, 0).arms),
      ...arms.flatMap((a) =>
        parts.flatMap((part) =>
          [0, 0.04, 0.07, 3].map((t) => dragArm(arms, a.id, part, t)),
        ),
      ),
    ];
    for (const { length } of edited.flat())
      if (length !== undefined) expect(length).toBeGreaterThanOrEqual(min);
    expect(setArmLength(arms, 'h', 5)[0]!.length).toBe(min);
  });

  it('lose and get an end', () => {
    const arms = setArmLength([hold('h', 1, 2)], 'h', undefined);
    expect(arms[0]).not.toHaveProperty('length');
    expect(setArmLength(arms, 'h', 5)[0]!.length).toBe(5);
  });

  it('do not change to a hand that is busy', () => {
    const arms: ArmAction[] = [
      hold('h', 1, 2),
      { ...hold('k', 2, 2), hand: 'far' },
    ];
    expect(canUseHand(arms, arms[0]!, 'far')).toBe(false);
    expect(canUseHand([arms[0]!], arms[0]!, 'far')).toBe(true);
  });
});

describe('the actors of a hold', () => {
  const s = scene(actor('a', 800, { arms: [hold('h', 1, 3)] }), prop('p', 860));

  it('drop the hold when the prop goes', () => {
    expect(removeActor(s, 'p').actors[0]).not.toHaveProperty('arms');
    expect(removeActor(s, 'a').actors).toHaveLength(1);
  });

  it('drop the pointing at an actor that goes', () => {
    const point = (id: string, target: PointTarget): ArmAction => ({
      type: 'point',
      id,
      t: 0,
      hand: 'near',
      length: 1,
      target,
    });
    const arms = [
      point('o', { actor: 'b' }),
      { ...point('x', { at: { x: 1, y: 2 } }), t: 3 },
    ];
    const s = scene(actor('a', 0, { arms }), actor('b', 100));
    expect(armsOf(removeActor(s, 'b'), 'a').map((a) => a.id)).toEqual(['x']);
  });

  it('take the place to put the prop with them', () => {
    const put = setPutPlace(s, holds(s)[0]!, { x: 900, y: 910 });
    const moved = moveActor(put.actors[0]!, { x: 10, y: 5 });
    expect(moved.arms![0]).toMatchObject({ to: { x: 910, y: 915 } });
  });
});
