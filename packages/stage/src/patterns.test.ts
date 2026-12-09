import { describe, expect, it } from 'vitest';

import { tileGrid } from './patterns.ts';

describe('tile grid', () => {
  it('covers the box with tiles that line up with the corner of the part', () => {
    const grid = tileGrid({ x: 0, y: 0, width: 250, height: 100 }, 100, 0, 1);
    expect(grid).toEqual([
      [0, 0],
      [100, 0],
      [200, 0],
      [0, 100],
      [100, 100],
      [200, 100],
    ]);
  });

  it('covers every corner of the box when the tiles are turned and scaled', () => {
    const box = { x: -40, y: 20, width: 300, height: 500 };
    const turn = -14;
    const scale = 1.3;
    const size = 150;
    const grid = tileGrid(box, size, turn, scale);
    const a = (turn * Math.PI) / 180;
    // Each corner of the box, in the space of the tiles, is in some tile.
    for (const [x, y] of [
      [box.x, box.y],
      [box.x + box.width, box.y + box.height],
      [box.x + box.width, box.y],
      [box.x, box.y + box.height],
    ] as const) {
      const u = (x * Math.cos(-a) - y * Math.sin(-a)) / scale;
      const v = (x * Math.sin(-a) + y * Math.cos(-a)) / scale;
      expect(
        grid.some(
          ([gx, gy]) => u >= gx && u < gx + size && v >= gy && v < gy + size,
        ),
      ).toBe(true);
    }
  });
});
