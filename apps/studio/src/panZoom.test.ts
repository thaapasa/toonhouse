import type { Pt } from '@toonhouse/model';
import { describe, expect, it } from 'vitest';

import {
  DEFAULT_PAN_ZOOM,
  isDefaultPanZoom,
  nextZoom,
  panBy,
  type PanZoom,
  previousZoom,
  zoomAround,
} from './panZoom.ts';

const UNIT = 500;

/** The point of the drawing under a point of the screen. */
const under = ({ zoom, offset }: PanZoom, at: Pt): Pt => ({
  x: offset.x + at.x / (zoom * UNIT),
  y: offset.y + at.y / (zoom * UNIT),
});

describe('zoomAround', () => {
  const view: PanZoom = { zoom: 1.3, offset: { x: 0.2, y: -0.4 } };
  const at = { x: 120, y: -260 };

  it('keeps the point under the pointer in place', () => {
    const next = zoomAround(view, 7, at, UNIT);
    expect(next.zoom).toBe(7);
    expect(under(next, at).x).toBeCloseTo(under(view, at).x);
    expect(under(next, at).y).toBeCloseTo(under(view, at).y);
  });

  it('keeps the offset when it zooms around the middle', () => {
    expect(zoomAround(view, 4, { x: 0, y: 0 }, UNIT).offset).toEqual(
      view.offset,
    );
  });

  it('keeps the point in place also at the ends of the range', () => {
    for (const [to, end] of [
      [100, 16],
      [0.01, 0.25],
    ] as const) {
      const next = zoomAround(view, to, at, UNIT);
      expect(next.zoom).toBe(end);
      expect(under(next, at).x).toBeCloseTo(under(view, at).x);
      expect(zoomAround(next, to, { x: 9, y: 9 }, UNIT)).toEqual(next);
    }
  });
});

describe('panBy', () => {
  it('moves the drawing with the pointer', () => {
    const view: PanZoom = { zoom: 4, offset: { x: 0.1, y: 0.2 } };
    const next = panBy(view, { x: 50, y: -30 }, UNIT);
    const before = under(view, { x: 10, y: 10 });
    const after = under(next, { x: 60, y: -20 });
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });
});

describe('the zoom steps', () => {
  it('go to the closest step on each side', () => {
    expect(nextZoom(1.3)).toBe(1.5);
    expect(previousZoom(1.3)).toBe(1);
  });

  it('go past the step that the zoom is at', () => {
    for (const zoom of [1, 1 + 1e-9, 1 - 1e-9]) {
      expect(nextZoom(zoom)).toBe(1.5);
      expect(previousZoom(zoom)).toBe(0.75);
    }
  });

  it('end at the ends of the range', () => {
    expect(nextZoom(16)).toBeUndefined();
    expect(previousZoom(0.25)).toBeUndefined();
  });
});

describe('isDefaultPanZoom', () => {
  it('notices a zoom and an offset', () => {
    expect(isDefaultPanZoom(DEFAULT_PAN_ZOOM)).toBe(true);
    expect(isDefaultPanZoom({ zoom: 1.1, offset: { x: 0, y: 0 } })).toBe(false);
    expect(isDefaultPanZoom({ zoom: 1, offset: { x: 0, y: 0.1 } })).toBe(false);
  });

  it('allows the rounding errors of a zoom in and back out', () => {
    const at = { x: 77, y: 31 };
    const near = zoomAround(DEFAULT_PAN_ZOOM, Math.exp(0.7), at, UNIT);
    const back = zoomAround(near, near.zoom * Math.exp(-0.7), at, UNIT);
    expect(isDefaultPanZoom(back)).toBe(true);
  });
});
