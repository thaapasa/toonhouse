import type { DrawNode } from '@toonhouse/renderer';
import { describe, expect, it } from 'vitest';

import { bentShapes } from './bent.ts';
import { BENT_UNIT, bentPath, parsePath } from './paths.ts';

type BentNode = Extract<DrawNode, { type: 'bent' }>;

/** A part of 100 by 100 whose corners move by `move`. */
const node = (
  move: (x: number, y: number) => [number, number],
  more: Partial<BentNode> = {},
): BentNode => ({
  type: 'bent',
  part: 'arm',
  width: 100,
  height: 100,
  columns: 1,
  rows: 2,
  corners: [0, 50, 100].flatMap((y) => [...move(0, y), ...move(100, y)]),
  ...more,
});
const still = node((x, y) => [x, y]);
/** The points of the path as x and y in turn, in the units of the grid. */
const numbers = (d: string) =>
  [...parsePath(d).points].map((n) => n * BENT_UNIT);

describe('bent paths', () => {
  it('stay as they are when the corners stay', () => {
    const d = bentPath(parsePath('M10 20l20 0v30h-20z'), still);
    expect(d.startsWith('M100 200')).toBe(true);
    expect(d.endsWith('z')).toBe(true);
    expect(Math.max(...numbers(d))).toBe(50);
  });

  it('read every way to write the same curve', () => {
    const path = (d: string) => bentPath(parsePath(d), still);
    const absolute = path('M10 10C20 10 30 20 30 30C30 40 20 50 10 50');
    expect(path('M10 10c10 0 20 10 20 20s-10 20-20 20')).toBe(absolute);
    expect(path('M0 0L40 0')).toBe(path('m0 0h40'));
  });

  it('move with the corners around them', () => {
    // The lower half leans to the right.
    const lean = node((x, y) => [x + Math.max(0, y - 50), y]);
    const [x0, y0, ...rest] = numbers(
      bentPath(parsePath('M10 40L10 90'), lean),
    );
    expect([x0, y0]).toEqual([10, 40]);
    expect(rest.at(-2)).toBeCloseTo(50);
    expect(rest.at(-1)).toBeCloseTo(90);
  });

  it('throw on an unknown command', () => {
    expect(() => parsePath('M0 0B1 1')).toThrow();
  });
});

describe('bent shapes', () => {
  const sources = {
    arm: '<svg viewBox="0 0 100 100"><path class="c-jacket" fill="#2060c0" d="M0 0h10v10z"/><path class="c-outline" fill="none" stroke="#000000" stroke-width="4" d="M0 0h10"/></svg>',
  };

  it('take the colors of the actor', () => {
    const [jacket, line] = bentShapes(still, 'arm', {
      sources,
      colors: { jacket: '#c02020' },
    });
    expect(jacket).toMatchObject({ fill: '#c02020' });
    expect(line).toMatchObject({
      stroke: '#000000',
      strokeWidth: 4 / BENT_UNIT,
    });
    expect(line!.fill).toBeUndefined();
  });

  it('get darker with the tint', () => {
    const [jacket] = bentShapes({ ...still, tint: '#808080' }, 'arm', {
      sources,
      colors: { jacket: '#c02020' },
    });
    expect(jacket!.fill).toBe('#601010');
  });

  it('have a pattern in the shape of the path', () => {
    const shapes = bentShapes(still, 'arm', {
      sources,
      patterns: { jacket: { kind: 'stars', color: '#ffffff' } },
    });
    expect(shapes).toHaveLength(3);
    expect(shapes[1]).toMatchObject({ clip: shapes[0]!.d, fill: '#ffffff' });
  });

  it('are none when the drawing is missing', () => {
    expect(bentShapes(still, 'leg', { sources })).toEqual([]);
  });
});
