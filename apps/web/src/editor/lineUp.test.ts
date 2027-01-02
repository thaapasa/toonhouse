import type { CastMember } from '@toonhouse/model';
import { describe, expect, it } from 'vitest';

import { CHARACTERS, PROPS } from '../library/index.ts';
import {
  castOrder,
  draggedScale,
  fitLineUp,
  layOut,
  lineUpArea,
  type LineUpItem,
  memberAt,
} from './lineUp.ts';
import { clampView, minZoom, rigBox } from './stageView.ts';

const MAGE = { kind: 'character', id: 'fantasy/mage' } as const;
const DWARF = { kind: 'character', id: 'fantasy/dwarf' } as const;
const CHEST = { kind: 'prop', id: 'fantasy/chest' } as const;

const member = (
  id: string,
  asset: CastMember['asset'],
  scale?: number,
): CastMember => ({
  id,
  name: id,
  asset,
  settings: scale === undefined ? {} : { scale },
});

/** An item with a drawing of the given size that stands on the ground. */
const item = (id: string, left: number, width: number, height: number) =>
  ({
    member: member(id, MAGE),
    asset: undefined,
    scale: 1,
    x: left + width / 2,
    box: { x: left, y: -height, width, height },
  }) satisfies LineUpItem;

const size = { width: 1200, height: 800 };
const margins = { left: 50, right: 50 };
const ids = (l: readonly CastMember[]) => l.map((m) => m.id);
const at = (items: readonly LineUpItem[], id: string) =>
  items.find((i) => i.member.id === id)!;

describe('castOrder', () => {
  it('puts the characters before the props and keeps their order', () => {
    const cast = [
      member('a', CHEST),
      member('b', MAGE),
      member('c', CHEST),
      member('d', DWARF),
    ];
    expect(ids(castOrder(cast))).toEqual(['b', 'd', 'a', 'c']);
  });
});

describe('layOut', () => {
  const cast = [member('a', MAGE), member('b', DWARF, 2), member('c', CHEST)];

  it('leaves equal gaps that grow with the tallest drawing', () => {
    const items = layOut(cast, null);
    const gaps = items
      .slice(1)
      .map((i, n) => i.box.x - items[n]!.box.x - items[n]!.box.width);
    const tallest = Math.max(...items.map((i) => i.box.height));
    for (const g of gaps) expect(g).toBeCloseTo(0.102 * tallest);
  });

  it('applies the sizes', () => {
    const small = at(layOut([member('b', DWARF)], null), 'b');
    const big = at(layOut(cast, null), 'b');
    expect(big.box.height).toBeCloseTo(2 * small.box.height);
    expect(big.box.y).toBeCloseTo(2 * small.box.y);
  });

  it('keeps a pinned ground point still when sizes change', () => {
    const before = at(layOut(cast, null), 'b').x;
    for (const scale of [0.1, 1, 30]) {
      const changed = cast.map((m) =>
        m.id === 'b' ? member('b', DWARF, scale) : m,
      );
      const items = layOut(changed, { id: 'b', x: before });
      expect(at(items, 'b').x).toBeCloseTo(before);
      const a = at(items, 'a').box;
      expect(a.x + a.width).toBeLessThan(at(items, 'b').box.x);
    }
  });

  it('ignores a pin on a cast member that is gone', () => {
    expect(layOut(cast, { id: 'x', x: 99 })).toEqual(layOut(cast, null));
  });

  it('gives a box to a cast member whose character is gone', () => {
    const [i] = layOut(
      [member('a', { kind: 'character', id: 'no/such' }, 2)],
      null,
    );
    expect(i!.asset).toBeUndefined();
    expect(i!.box.height).toBe(1200);
  });
});

describe('fitLineUp', () => {
  it('fits a wide row between the margins', () => {
    const items = [item('a', 100, 1000, 500), item('b', 1200, 1100, 500)];
    const v = fitLineUp(items, size, margins);
    expect(v.zoom).toBeCloseTo(0.5);
    expect((100 - v.x) * v.zoom).toBeCloseTo(50);
    expect((2300 - v.x) * v.zoom).toBeCloseTo(1150);
  });

  it('fits a tall drawing above the ground line', () => {
    const v = fitLineUp([item('a', 0, 100, 5140)], size, margins);
    expect(v.zoom).toBeCloseTo(0.1);
    // The ground line is 210 pixels above the bottom.
    expect((0 - v.y) * v.zoom).toBeCloseTo(590);
  });

  it("doesn't blow up one small prop, and centers it", () => {
    const v = fitLineUp([item('a', 0, 100, 100)], size, margins);
    expect(v.zoom).toBe(0.62);
    expect((50 - v.x) * v.zoom).toBeCloseTo(600);
  });

  it('makes room for the library panel', () => {
    const v = fitLineUp([item('a', 0, 1656, 100)], size, {
      left: 372,
      right: 0,
    });
    expect(v.zoom).toBeCloseTo(0.5);
    expect((0 - v.x) * v.zoom).toBeCloseTo(372);
  });
});

describe('lineUpArea', () => {
  const fit = fitLineUp([item('a', 0, 2200, 500)], size, margins);

  it('has the fit view as the smallest zoom', () => {
    const area = lineUpArea(fit, fit, size);
    expect(minZoom(area)).toBeCloseTo(fit.zoom);
    expect(clampView(area, { ...fit, zoom: 0.01 }).zoom).toBeCloseTo(fit.zoom);
  });

  it("doesn't move a view that is outside the fit view", () => {
    const view = { zoom: fit.zoom / 2, x: -3000, y: -1000 };
    const v = clampView(lineUpArea(fit, view, size), view);
    expect(v.zoom).toBeCloseTo(view.zoom);
    expect(v.x).toBeCloseTo(view.x);
    expect(v.y).toBeCloseTo(view.y);
  });
});

describe('memberAt', () => {
  it('reaches a finger wide around a tiny drawing', () => {
    const items = [item('a', 0, 4, 4)];
    expect(memberAt(items, { x: -20, y: 0 }, 1)).toBe('a');
    expect(memberAt(items, { x: -24, y: 0 }, 1)).toBeNull();
    expect(memberAt(items, { x: -50, y: 0 }, 0.4)).toBe('a');
  });

  it('picks the nearest of two tiny drawings', () => {
    const items = [item('a', 0, 4, 4), item('b', 14, 4, 4)];
    expect(memberAt(items, { x: 8, y: -2 }, 1)).toBe('a');
    expect(memberAt(items, { x: 10, y: -2 }, 1)).toBe('b');
  });

  it('picks a tiny drawing beside a giant', () => {
    const items = [item('a', 0, 500, 5000), item('b', 530, 4, 4)];
    expect(memberAt(items, { x: 520, y: -2 }, 1)).toBe('b');
    expect(memberAt(items, { x: 490, y: -2 }, 1)).toBe('a');
  });

  it('takes a tap on the name', () => {
    expect(memberAt([item('a', 0, 50, 50)], { x: 25, y: 50 }, 1)).toBe('a');
    expect(memberAt([item('a', 0, 50, 50)], { x: 25, y: 60 }, 1)).toBeNull();
  });
});

describe('draggedScale', () => {
  it('follows the corner of a tall drawing', () => {
    const corner = { x: 30, y: -400 };
    expect(draggedScale(1, corner, { x: 0, y: 0 })).toBe(1);
    expect(draggedScale(1, corner, { x: 30, y: -400 })).toBe(2);
    expect(draggedScale(2, corner, { x: -15, y: 200 })).toBe(1);
  });

  it('follows the corner of a drawing that lies on the ground', () => {
    expect(draggedScale(1, { x: 200, y: -4 }, { x: 100, y: -2 })).toBe(1.5);
  });

  it('stays inside the limits', () => {
    const corner = { x: 0, y: -100 };
    expect(draggedScale(1, corner, { x: 0, y: 500 })).toBe(0.01);
    expect(draggedScale(900, corner, { x: 0, y: -500 })).toBe(1000);
  });
});

describe('the library', () => {
  it('has a box for every character and prop', () => {
    for (const { id, rig } of [...CHARACTERS, ...PROPS]) {
      const box = rigBox(rig);
      expect(box?.width, id).toBeGreaterThan(0);
      expect(box?.height, id).toBeGreaterThan(0);
    }
  });
});
