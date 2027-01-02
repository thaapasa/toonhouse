// The zoom of the close-up of a cast member, and the time of the clip that
// plays there.
import type { Clip, Rig } from '@toonhouse/model';
import type { Bounds } from '@toonhouse/renderer';

/** From the ground line to the bottom of the stage, in CSS pixels. */
export const CLOSE_UP_FLOOR = 110;
/** The space for the arrows on each side, in CSS pixels. */
const SIDE = 80;
/**
 * How much of its room the drawing fills when it opens. The rest is for the
 * size to grow before the zoom changes, and for the clips that reach higher
 * than the rest pose, such as a jump.
 */
const OPENING = 0.8;
/** The pause before a clip that plays once starts again, in seconds. */
const PAUSE = 0.8;

export interface CloseUpZoom {
  /** What the zoom was made for. A new size of the stage opens it again. */
  width: number;
  height: number;
  /** CSS pixels for one rig pixel. */
  zoom: number;
}

/**
 * The zoom for a drawing in `box`, with its size applied. It stays at `kept`
 * while the drawing fits, so that the user sees the size change. It gets
 * smaller only as much as needed, and never larger, so that a larger size never
 * makes the drawing smaller on the screen. Returns `kept` itself if it stays.
 */
export function closeUpZoom(
  kept: CloseUpZoom | null,
  box: Bounds,
  size: { width: number; height: number },
): CloseUpZoom {
  const { width, height } = size;
  const ground = height - CLOSE_UP_FLOOR;
  const most = Math.min(
    Math.max(width - 2 * SIDE, 1) / box.width,
    Math.max(ground, 1) / Math.max(-box.y, 1),
    // A prop can be below its ground point, such as a rug.
    CLOSE_UP_FLOOR / Math.max(box.y + box.height, 1),
  );
  if (kept && kept.width === width && kept.height === height)
    return kept.zoom <= most ? kept : { ...kept, zoom: most };
  return { width, height, zoom: most * OPENING };
}

/** Whether the clips move the rig. Most props have nothing that sways. */
export const hasMotion = (rig: Rig): boolean =>
  rig.kind !== 'prop' || rig.bones.some((b) => b.sway);

/** How long one round of a clip takes, with the pause of one that plays once. */
export const roundLength = (clip: Clip): number =>
  clip.loops ? clip.duration : clip.duration + PAUSE;

/** The frame of a clip in its round. In the pause, it stays at its end. */
export const roundFrame = (clip: Clip, t: number) =>
  clip.frameAt(Math.min(t, clip.duration));
