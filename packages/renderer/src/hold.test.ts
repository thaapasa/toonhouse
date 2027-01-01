import type {
  Actor,
  ArmAction,
  Background,
  Hand,
  JointedRig,
  PointTarget,
  PropRig,
  Pt,
} from '@toonhouse/model';
import { describe, expect, it } from 'vitest';

import testHills from '../../../assets/fixtures/backgrounds/test-hills/background.json';
import explorer from '../../../assets/packs/fantasy/characters/explorer/rig.json';
import lantern from '../../../assets/packs/fantasy/props/lantern/rig.json';
import sword from '../../../assets/packs/fantasy/props/sword/rig.json';
import boy from '../../../assets/packs/sunny/characters/blond-boy/rig.json';
import { actorScaleAt } from './background.ts';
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

describe('gestures and pointing', () => {
  const gesture = (
    kind: 'raise' | 'hip' | 'think',
    more: Partial<Extract<ArmAction, { type: 'gesture' }>> = {},
  ): ArmAction => ({
    type: 'gesture',
    id: 'g',
    gesture: kind,
    t: 1,
    hand: 'near',
    length: 3,
    ...more,
  });
  const point = (
    target: PointTarget,
    more: Partial<Extract<ArmAction, { type: 'point' }>> = {},
  ): ArmAction => ({
    type: 'point',
    id: 'o',
    target,
    t: 1,
    hand: 'near',
    length: 9,
    ...more,
  });
  const pivot = (p: ReturnType<typeof placed>, name: string) =>
    p.rigOutline.pivots.find((v) => v.name === name)!.at;
  const wrist = (actors: Actor[], t: number) =>
    pivot(placed(actors, 'a', t), 'wristNear');
  const plain = (t: number) => wrist([person('a', 800)], t);

  /** How far the arm is from the direction to a point in the scene, 0 to π. */
  const off = (actors: Actor[], to: Pt, t: number) => {
    const p = placed(actors, 'a', t);
    const shoulder = pivot(p, 'shoulderNear');
    const hand = pivot(p, 'wristNear');
    const { at } = p.state;
    const scale = actorScaleAt(bg, at.y);
    const aim = {
      x: (to.x - at.x) / scale - shoulder.x,
      y: (to.y - at.y) / scale - shoulder.y,
    };
    const arm = { x: hand.x - shoulder.x, y: hand.y - shoulder.y };
    return Math.abs(
      Math.atan2(aim.x * arm.y - aim.y * arm.x, aim.x * arm.x + aim.y * arm.y),
    );
  };

  it('moves the hand and brings it back', () => {
    for (const kind of ['raise', 'hip', 'think'] as const) {
      const own = [person('a', 800, [gesture(kind)])];
      expect(gap(wrist(own, 2.5), plain(2.5))).toBeGreaterThan(20);
      expect(wrist(own, 4)).toEqual(plain(4));
    }
    const up = placed([person('a', 800, [gesture('raise')])], 'a', 2.5);
    expect(pivot(up, 'wristNear').y).toBeLessThan(pivot(up, 'head').y);
  });

  it('keeps carrying a prop instead of a hand on the hip or the chin', () => {
    const props = [prop('p', 800)];
    const carried = wrist([person('a', 800, [hold('h', 0)]), ...props], 2.5);
    const at = (kind: 'raise' | 'hip' | 'think') =>
      wrist([person('a', 800, [hold('h', 0), gesture(kind)]), ...props], 2.5);
    expect(at('hip')).toEqual(carried);
    expect(at('think')).toEqual(carried);
    expect(at('raise').y).toBeLessThan(carried.y - 50);
  });

  it('points at a place, also behind a mirrored actor', () => {
    for (const facing of [1, -1] as const)
      for (const at of [
        { x: 1500, y: 700 },
        { x: 100, y: 800 },
      ]) {
        const own = [{ ...person('a', 800, [point({ at })]), facing }];
        expect(off(own, at, 3)).toBeLessThan(0.02);
      }
  });

  it('follows a target that moves', () => {
    const walker: Actor = {
      ...person('b', 1000),
      actions: [{ id: 'w', t: 0, clip: 'walk', path: [{ x: 2500, y: 500 }] }],
    };
    const own = [person('a', 800, [point({ actor: 'b' })]), walker];
    for (const t of [2, 4]) {
      const b = placed(own, 'b', t);
      const { at } = b.state;
      const shoulder = pivot(b, 'shoulderNear').y * actorScaleAt(bg, at.y);
      const chest = {
        x: at.x,
        y: at.y + 0.9 * shoulder,
      };
      expect(off(own, chest, t)).toBeLessThan(0.15);
    }
    expect(gap(wrist(own, 2), wrist(own, 4))).toBeGreaterThan(5);
  });

  it('points at a prop on the ground, in a hand and put down', () => {
    const to = { x: 1700, y: 900 };
    const own = [
      person('a', 300, [point({ actor: 'p' })]),
      person('b', 1000, [hold('h', 3, 4, { to })]),
      prop('p', 1060),
    ];
    expect(off(own, { x: 1060, y: 880 }, 2)).toBeLessThan(0.1);
    const ground = wrist(own, 2);
    const held = wrist(own, 5);
    expect(held.y).toBeLessThan(ground.y - 10);
    expect(off(own, { x: 1700, y: 880 }, 8)).toBeLessThan(0.1);
    // The arm follows the prop into the hand and out of it without a jump.
    for (let t = 2; t < 9; t += 1 / 30)
      expect(gap(wrist(own, t), wrist(own, t + 1 / 30))).toBeLessThan(25);
  });

  it('points at a character of another kind', () => {
    const boy: Actor = {
      ...person('b', 1400),
      asset: { kind: 'character', id: 'boy' },
      arms: [],
    };
    const own = [person('a', 300, [point({ actor: 'b' })]), boy];
    expect(off(own, { x: 1400, y: 800 }, 3)).toBeLessThan(0.15);
  });

  it('ignores a target that is not there', () => {
    const own = [person('a', 800, [point({ actor: 'gone' })])];
    expect(wrist(own, 3)).toEqual(plain(3));
  });

  it('bends the arm, so that the finger stops at a near target', () => {
    const near = [person('a', 800, [point({ at: { x: 850, y: 800 } })])];
    const far = [person('a', 800, [point({ at: { x: 2000, y: 800 } })])];
    expect(wrist(near, 3).x).toBeLessThan(wrist(far, 3).x - 10);
  });

  it('draws the pointing hand, or the relaxed one without it', () => {
    const own = [person('a', 800, [point({ at: { x: 1500, y: 700 } })])];
    const hands = (rig: JointedRig) => {
      const scene = castScene({ id: 's', background: 'b', actors: own }, []);
      const { actors } = sceneFrame(
        scene,
        bg,
        { ...library, rig: () => rig },
        3,
      );
      return JSON.stringify(actors[0]!.drawing).includes('"handPoint"');
    };
    const without: JointedRig = {
      ...rigs.explorer,
      parts: { ...rigs.explorer.parts },
    };
    delete without.parts.handPoint;
    const part = {
      svg: '',
      width: 1060,
      height: 420,
      pivot: { x: 260, y: 235 },
    };
    const withHand: JointedRig = {
      ...without,
      parts: { ...without.parts, handPoint: part },
      hands: { ...without.hands, handPoint: { angle: 90 } },
    };
    expect(hands(without)).toBe(false);
    expect(hands(withHand)).toBe(true);
  });
});
