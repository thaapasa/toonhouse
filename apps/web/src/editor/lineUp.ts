// The layout of the line-up in the cast view: where each cast member stands,
// the zoom that fits them all, and what a tap or a drag hits.
//
// The line-up uses the pixels of the rigs, with the ground line at y = 0. Each
// cast member has its own size applied, so the proportions are the same as in
// a scene, where actors at the same place get the same size from the
// background. At zoom 1, one rig pixel is one CSS pixel.
import type { CastMember, Pt } from '@toonhouse/model';
import { type Bounds, fullSettings } from '@toonhouse/renderer';

import { pieceAsset, type RigAsset, rigAsset } from '../library/index.ts';
import { savedScale } from './castEdit.ts';
import {
  rigBox,
  type StageArea,
  type StageView,
  viewRect,
} from './stageView.ts';

/** The space between two drawings, as a part of the height of the tallest. */
const GAP = 0.102;
/** From the ground line to the bottom of the area, in CSS pixels. */
const FLOOR = 210;
/** The space that the fit view leaves above the tallest, in CSS pixels. */
const TOP = 76;
/** The largest zoom of the fit view, so that a small prop doesn't fill it. */
const MAX_FIT_ZOOM = 0.62;
/** How far from a drawing a tap still hits it, in CSS pixels. */
const TAP_REACH = 22;
/** From the ground line to under the names, in CSS pixels. */
const NAME_BOTTOM = 34;
/** The shortest line that a drag of the size measures, in CSS pixels. */
const MIN_DRAG_LENGTH = 16;

/** The box of a cast member whose character or prop the library doesn't have. */
const MISSING_BOX: Bounds = { x: -150, y: -600, width: 300, height: 600 };

export interface LineUpItem {
  member: CastMember;
  /** Undefined if the library doesn't have the character or the prop. */
  asset: RigAsset | undefined;
  scale: number;
  /** Where the ground point is. */
  x: number;
  /** The box of the drawing in the line-up. */
  box: Bounds;
}

/** A cast member whose ground point stays at `x` when sizes change. */
export interface Pin {
  id: string;
  x: number;
}

/** The space that the row leaves free at the sides, in CSS pixels. */
export interface Margins {
  left: number;
  right: number;
}

export interface Size {
  width: number;
  height: number;
}

/** The characters and then the props, both in the order of the cast. */
export const castOrder = (cast: readonly CastMember[]): CastMember[] => [
  ...cast.filter((m) => m.asset.kind === 'character'),
  ...cast.filter((m) => m.asset.kind === 'prop'),
];

/** Puts the cast side by side with equal gaps between the drawings. */
export function layOut(
  cast: readonly CastMember[],
  pin: Pin | null,
): LineUpItem[] {
  const sized = castOrder(cast).map((member) => {
    const { scale, pieces } = fullSettings(member.settings);
    const asset = rigAsset(member.asset);
    const b = (asset && rigBox(pieceAsset(asset, pieces).rig)) ?? MISSING_BOX;
    const box = {
      x: b.x * scale,
      y: b.y * scale,
      width: b.width * scale,
      height: b.height * scale,
    };
    return { member, asset, scale, box };
  });
  const gap = GAP * Math.max(0, ...sized.map((i) => i.box.height));
  let left = 0;
  const items = sized.map((i): LineUpItem => {
    const x = left - i.box.x;
    left += i.box.width + gap;
    return { ...i, x, box: { ...i.box, x: i.box.x + x } };
  });
  const pinned = pin && items.find((i) => i.member.id === pin.id);
  if (!pinned) return items;
  const d = pin.x - pinned.x;
  return items.map((i) => ({
    ...i,
    x: i.x + d,
    box: { ...i.box, x: i.box.x + d },
  }));
}

/** The view that shows the whole row between the margins. */
export function fitLineUp(
  items: readonly LineUpItem[],
  size: Size,
  margins: Margins,
): StageView {
  const left = items[0]?.box.x ?? 0;
  const last = items.at(-1)?.box;
  const row = last ? last.x + last.width - left : 0;
  const tallest = Math.max(0, ...items.map((i) => -i.box.y));
  const ground = size.height - FLOOR;
  const width = Math.max(size.width - margins.left - margins.right, 1);
  const zoom = Math.min(
    width / Math.max(row, 1),
    Math.max(ground - TOP, 1) / Math.max(tallest, 1),
    MAX_FIT_ZOOM,
  );
  return {
    zoom,
    // A row narrower than the space is in the middle of it.
    x: left - (margins.left + (width - row * zoom) / 2) / zoom,
    y: -ground / zoom,
  };
}

/**
 * Where the view can go: over what the fit view shows. A size change keeps the
 * view still, so the view can be outside that. Then the area covers it too, so
 * that the next pan or zoom starts from the view without a jump.
 */
export function lineUpArea(
  fit: StageView,
  view: StageView,
  size: Size,
): StageArea {
  const home = { x: 0, y: 0, ...size };
  const area = { home, stage: home };
  const a = viewRect(area, fit);
  const b = viewRect(area, view);
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    home,
    stage: {
      x,
      y,
      width: Math.max(a.x + a.width, b.x + b.width) - x,
      height: Math.max(a.y + a.height, b.y + b.height) - y,
    },
  };
}

/**
 * The cast member at a point, or null. The nearest one within the reach of a
 * finger wins, so a tiny one is as easy to hit as a large one. Its name below
 * the ground line counts too.
 */
export function memberAt(
  items: readonly LineUpItem[],
  p: Pt,
  zoom: number,
): string | null {
  let hit: string | null = null;
  let nearest = TAP_REACH / zoom;
  for (const { member, box } of items) {
    const bottom = Math.max(box.y + box.height, NAME_BOTTOM / zoom);
    const dx = Math.max(box.x - p.x, 0, p.x - box.x - box.width);
    const dy = Math.max(box.y - p.y, 0, p.y - bottom);
    const d = Math.hypot(dx, dy);
    if (d <= nearest) {
      nearest = d;
      hit = member.id;
    }
  }
  return hit;
}

/**
 * The size after a drag of the handle by `d`. `corner` is the top right corner
 * of the drawing from its ground point when the drag started, both in CSS
 * pixels. The drag counts along the line from the ground point to the corner,
 * because the height alone is almost zero for a sword that lies on the ground.
 */
export function draggedScale(scale: number, corner: Pt, d: Pt): number {
  const length = Math.max(Math.hypot(corner.x, corner.y), MIN_DRAG_LENGTH);
  const along = (d.x * corner.x + d.y * corner.y) / length ** 2;
  return savedScale(scale * Math.max(1 + along, 0));
}
