import type { Pt } from '@toonhouse/model';

/** How close the view of a drawing is, and what is in the middle of it. */
export interface PanZoom {
  /** At 1, the view fits the drawing. */
  zoom: number;
  /**
   * How far the middle of the view is from its default place. The unit is the
   * size of the drawing, so the view keeps its place when the viewport is
   * resized, and shows about the same place of a drawing of another size.
   */
  offset: Pt;
}

export const DEFAULT_PAN_ZOOM: PanZoom = { zoom: 1, offset: { x: 0, y: 0 } };

/** The steps of the zoom buttons. */
const ZOOMS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8, 12, 16] as const;
const MIN_ZOOM = ZOOMS[0];
const MAX_ZOOM = ZOOMS[ZOOMS.length - 1]!;

/** The zoom as the toolbar shows it. */
export const zoomPercent = (zoom: number) => Math.round(zoom * 100);

// The steps compare the shown percents. A wheel can leave the zoom a hair from
// a step, and then a button would go to that step and seem to do nothing.

/** The next step above the zoom, or `undefined` at the last one. */
export const nextZoom = (zoom: number): number | undefined =>
  ZOOMS.find((z) => zoomPercent(z) > zoomPercent(zoom));

/** The next step below the zoom, or `undefined` at the first one. */
export const previousZoom = (zoom: number): number | undefined =>
  ZOOMS.findLast((z) => zoomPercent(z) < zoomPercent(zoom));

/**
 * Zooms so that the point of the drawing under `at` stays under it. `at` is in
 * screen pixels from the middle of the view, and `unit` is the size of the
 * drawing in screen pixels at the zoom 1.
 */
export function zoomAround(
  { zoom, offset }: PanZoom,
  to: number,
  at: Pt,
  unit: number,
): PanZoom {
  const next = Math.min(Math.max(to, MIN_ZOOM), MAX_ZOOM);
  const k = (1 / zoom - 1 / next) / unit;
  return {
    zoom: next,
    offset: { x: offset.x + at.x * k, y: offset.y + at.y * k },
  };
}

/** Moves the drawing by `d` screen pixels. See `zoomAround` for `unit`. */
export function panBy({ zoom, offset }: PanZoom, d: Pt, unit: number): PanZoom {
  const k = 1 / (zoom * unit);
  return { zoom, offset: { x: offset.x - d.x * k, y: offset.y - d.y * k } };
}

/** Whether the view is at its default, apart from rounding errors. */
export const isDefaultPanZoom = ({ zoom, offset }: PanZoom) =>
  [zoom - 1, offset.x, offset.y].every((d) => Math.abs(d) < 1e-6);
