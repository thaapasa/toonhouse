import type {
  Actor,
  ArmAction,
  Background,
  Hand,
  JointedRig,
  PropRig,
  Pt,
} from '@toonhouse/model';
import { describe, expect, it } from 'vitest';

import testHills from '../../../assets/fixtures/backgrounds/test-hills/background.json';
import explorer from '../../../assets/packs/fantasy/characters/explorer/rig.json';
import lantern from '../../../assets/packs/fantasy/props/lantern/rig.json';
import sword from '../../../assets/packs/fantasy/props/sword/rig.json';
import boy from '../../../assets/packs/sunny/characters/blond-boy/rig.json';
import { castScene } from './cast.ts';
import type { DrawNode } from './draw.ts';
import { type Library, sceneFrame } from './frame.ts';
import { sceneHolds } from './hold.ts';
import { sceneLength } from './scene.ts';

const bg = testHills as Background;
const rigs = {
  explorer: explorer as unknown as JointedRig,
  lantern: lantern as unknown as PropRig,
  sword: sword as unknown as PropRig,
  boy: boy as unknown as JointedRig,
};
const library: Library = {
  rig: ({ id }) => rigs[id as keyof typeof rigs],
  background: () => bg,
  actorFont: () => 'bangers',
  backgroundFont: () => 'bangers',
};

const person = (id: string, x: number, arms: ArmAction[] = []): Actor => ({
  id,
  asset: { kind: 'character', id: 'explorer' },
  at: { x, y: 900 },
  facing: 1,
  actions: [],
  arms,
});
const prop = (id: string, x: number, asset = 'lantern'): Actor => ({
  id,
  asset: { kind: 'prop', id: asset },
  at: { x, y: 902 },
  facing: 1,
  actions: [],
});
const hold = (
  id: string,
  t: number,
  length?: number,
  more: Partial<Extract<ArmAction, { type: 'hold' }>> = {},
): ArmAction => ({
  type: 'hold',
  id,
  t,
  hand: 'near',
  prop: 'p',
  ...(length !== undefined && { length }),
  ...more,
});

const frame = (actors: Actor[], t: number) =>
  sceneFrame(
    castScene({ id: 's', background: 'b', actors }, []),
    bg,
    library,
    t,
  );
const placed = (actors: Actor[], id: string, t: number) =>
  frame(actors, t).actors.find((p) => p.actor.id === id)!;
const holdsOf = (actors: Actor[]) =>
  sceneHolds(castScene({ id: 's', background: 'b', actors }, []).actors, (a) =>
    library.rig(a.asset),
  );
const gap = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** The actors that a drawing has groups for. */
const drawn = (n: DrawNode): string[] =>
  n.type === 'group'
    ? [
        ...(n.actor === undefined ? [] : [n.actor]),
        ...n.children.flatMap(drawn),
      ]
    : [];

describe('holding a prop', () => {
  const scene = [person('a', 800, [hold('h', 1, 4)]), prop('p', 860)];

  it('leaves the prop alone until the hand gets to it', () => {
    const p = placed(scene, 'p', 1.5);
    expect(p.hold).toBeNull();
    expect(p.state.at).toEqual({ x: 860, y: 902 });
  });

  it('carries it with the hand, off the ground', () => {
    const p = placed(scene, 'p', 3);
    expect(p.hold?.holder.id).toBe('a');
    expect(p.box!.y + p.box!.height).toBeLessThan(880);
    expect(p.anchor.at).toEqual(p.state.at);
  });

  it('draws the prop once, inside the drawing of the holder', () => {
    for (const t of [0.5, 3, 6]) {
      expect(
        drawn(frame(scene, t).node).filter((id) => id === 'p'),
        `at ${t}`,
      ).toHaveLength(1);
    }
    expect(drawn(placed(scene, 'a', 3).drawing!.node)).toContain('p');
  });

  it('puts it down in front, where it stays', () => {
    const p = placed(scene, 'p', 5.1);
    expect(p.hold).toBeNull();
    expect(p.state.at.x).toBeGreaterThan(820);
    expect(p.state.at.y).toBeGreaterThan(900);
    expect(placed(scene, 'p', 60).state.at).toEqual(p.state.at);
  });

  it('puts it down at the place that the action gives', () => {
    const to = { x: 900, y: 920 };
    const own = [person('a', 800, [hold('h', 1, 4, { to })]), prop('p', 860)];
    expect(placed(own, 'p', 6).state.at).toEqual(to);
  });

  it.each(['near', 'far'] as const)(
    'moves the prop without a jump in the %s hand',
    (hand: Hand) => {
      const walk = {
        id: 'w',
        t: 3,
        clip: 'walk' as const,
        path: [{ x: 1200, y: 960 }],
      };
      // The prop is too far for the arm, so it has to slide to the hand.
      const own = [
        { ...person('a', 800, [hold('h', 1, 9, { hand })]), actions: [walk] },
        prop('p', 950),
      ];
      const fps = 120;
      for (let t = 0.5; t < 11; t += 1 / fps) {
        const a = placed(own, 'p', t).state.at;
        const b = placed(own, 'p', t + 1 / fps).state.at;
        expect(gap(a, b), `at ${t.toFixed(2)}`).toBeLessThan(12);
      }
    },
  );

  it('has the prop in the hand from the start', () => {
    const own = [person('a', 800, [hold('h', 0)]), prop('p', 2000)];
    const p = placed(own, 'p', 0);
    expect(p.hold).not.toBeNull();
    expect(Math.abs(p.state.at.x - 800)).toBeLessThan(200);
    expect(gap(placed(own, 'p', 100).state.at, p.state.at)).toBeLessThan(30);
  });

  it('mirrors the prop with its holder', () => {
    const right = [person('a', 800, [hold('h', 0)]), prop('p', 800)];
    const left = [
      { ...right[0]!, facing: -1 as const },
      { ...right[1]!, facing: -1 as const },
    ];
    const a = placed(right, 'p', 1);
    const b = placed(left, 'p', 1);
    expect(b.state.at.x - 800).toBeCloseTo(800 - a.state.at.x);
    expect(b.state.at.y).toBeCloseTo(a.state.at.y);
    expect(b.state.facing).toBe(-1);
  });

  it('keeps the size of the prop when the holder is larger', () => {
    const big = [
      { ...person('a', 800, [hold('h', 0)]), overrides: { scale: 1.6 } },
      prop('p', 800),
    ];
    const small = [person('a', 800, [hold('h', 0)]), prop('p', 800)];
    expect(placed(big, 'p', 1).anchor.size).toBeCloseTo(
      placed(small, 'p', 1).anchor.size,
    );
  });

  it('does not count the prop in the box of the holder', () => {
    const own = [person('a', 800, [hold('h', 0)]), prop('p', 800, 'sword')];
    const { box } = placed(own, 'a', 1);
    const tip = placed(own, 'p', 1).box!;
    expect(tip.x + tip.width).toBeGreaterThan(box!.x + box!.width);
  });

  it('holds one prop in each hand', () => {
    const own = [
      person('a', 800, [
        hold('h', 0),
        hold('k', 1, 4, { hand: 'far', prop: 'q' }),
      ]),
      prop('p', 800),
      prop('q', 850, 'sword'),
    ];
    const { actors } = frame(own, 3);
    expect(actors.filter((p) => p.hold)).toHaveLength(2);
  });

  it('gives the prop to the hand that takes it next', () => {
    const own = [
      person('a', 800, [hold('h', 0)]),
      { ...person('b', 950, [hold('k', 2, 4)]), facing: -1 as const },
      prop('p', 800),
    ];
    const [first, second] = holdsOf(own);
    expect(first).toMatchObject({ given: true, end: second!.grab });
    const before = placed(own, 'p', second!.grab - 1e-6);
    const after = placed(own, 'p', second!.grab);
    expect(before.hold?.holder.id).toBe('a');
    expect(after.hold?.holder.id).toBe('b');
    expect(gap(before.state.at, after.state.at)).toBeLessThan(0.5);
    expect(after.box!.width).toBeCloseTo(before.box!.width, 1);
    expect(placed(own, 'p', 10).state.at.x).toBeLessThan(950);
  });

  it('ends a hold when the same hand takes another prop', () => {
    const own = [
      person('a', 800, [hold('h', 0), hold('k', 3, undefined, { prop: 'q' })]),
      prop('p', 800),
      prop('q', 850),
    ];
    expect(holdsOf(own)[0]).toMatchObject({ end: 3, given: false });
    expect(placed(own, 'p', 4).hold).toBeNull();
  });

  it('ignores what it cannot hold', () => {
    const missing = [person('a', 800, [hold('h', 0)])];
    expect(() => frame(missing, 1)).not.toThrow();
    const each = [
      person('a', 800, [hold('h', 0, undefined, { prop: 'b' })]),
      person('b', 900, [hold('h', 0, undefined, { prop: 'a' })]),
    ];
    expect(frame(each, 1).actors.every((p) => !p.hold)).toBe(true);
    // A character without jointed arms.
    const cutout = [
      { ...missing[0]!, asset: { kind: 'character' as const, id: 'boy' } },
      prop('p', 860),
    ];
    expect(placed(cutout, 'p', 1).hold).toBeNull();
  });

  it('copes with a hold as short as the format allows', () => {
    const own = [person('a', 800, [hold('h', 1, 0.1)]), prop('p', 860)];
    for (let t = 0.9; t < 2; t += 0.01) {
      const { x, y } = placed(own, 'p', t).state.at;
      expect(Number.isFinite(x + y)).toBe(true);
    }
  });

  it('keeps the scene going until the hold ends', () => {
    const own = castScene(
      {
        id: 's',
        background: 'b',
        actors: [person('a', 0, [hold('h', 1, 30)])],
      },
      [],
    );
    expect(sceneLength(own, bg, () => 'jointed')).toBeGreaterThanOrEqual(31);
  });
});

describe('waving while the body does something else', () => {
  it('lifts the hand above the shoulder and leaves the legs alone', () => {
    const walk = {
      id: 'w',
      t: 0,
      clip: 'walk' as const,
      path: [{ x: 2000, y: 900 }],
    };
    const wave: ArmAction = {
      type: 'wave',
      id: 'v',
      t: 1,
      hand: 'near',
      length: 3,
    };
    const plain = { ...person('a', 200), actions: [walk] };
    const waving = { ...person('a', 200, [wave]), actions: [walk] };
    const at = (a: Actor, name: string, t: number) =>
      placed([a], 'a', t).rigOutline.pivots.find((p) => p.name === name)!.at;
    expect(at(waving, 'wristNear', 2.5).y).toBeLessThan(
      at(waving, 'shoulderNear', 2.5).y,
    );
    expect(at(waving, 'ankleNear', 2.5)).toEqual(at(plain, 'ankleNear', 2.5));
    expect(at(waving, 'wristNear', 4.1)).toEqual(at(plain, 'wristNear', 4.1));
  });
});
