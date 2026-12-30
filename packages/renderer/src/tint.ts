// Tints multiply the colors of a drawing by a color, such as the blue of the
// night or the gray of the far side of a character. The renderer writes the
// tinted colors into the shapes that it draws, and gives each part its tint,
// which the app multiplies the colors of the part by. It doesn't leave a
// filter for the app to draw, because SVG filters are slow in Safari: the
// browser draws everything under a filter again on the CPU whenever anything
// under it moves.
import type { DrawNode, GradientStop } from './draw.ts';

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/** The red, green and blue of a CSS hex color, from 0 to 255, or null. */
function channels(color: string): [number, number, number] | null {
  const m = HEX.exec(color);
  if (!m) return null;
  const h = m[1]!;
  if (h.length === 3) {
    return [0, 1, 2].map((i) => parseInt(h[i]! + h[i]!, 16)) as [
      number,
      number,
      number,
    ];
  }
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [
    number,
    number,
    number,
  ];
}

const toHex = (v: number) => Math.round(v).toString(16).padStart(2, '0');

/**
 * `color` multiplied by `tint`, both CSS hex colors. The alpha of an 8-digit
 * color stays. A color that isn't hex, such as `none`, stays as it is.
 */
export function multiplyColor(color: string, tint: string): string {
  const c = channels(color);
  const t = channels(tint);
  if (!c || !t) return color;
  const alpha = color.length === 9 ? color.slice(7) : '';
  return `#${c.map((v, i) => toHex((v * t[i]!) / 255)).join('')}${alpha}`;
}

/**
 * The levels of each channel of the tint of a part. The app styles all the
 * shapes of a part again when its tint changes, so a tint that changes over
 * time, such as under clouds that get darker, changes the part only when it
 * gets to the next level.
 */
const PART_TINT_LEVELS = 64;

/** `tint` rounded to the levels of a part tint. */
export function partTint(tint: string): string {
  const t = channels(tint);
  if (!t) return tint;
  const step = 255 / (PART_TINT_LEVELS - 1);
  return `#${t.map((v) => toHex(Math.round(v / step) * step)).join('')}`;
}

/** The gray that multiplies a color to `shade` of its brightness. */
export const shadeTint = (shade: number) =>
  `#${toHex(Math.min(Math.max(shade, 0), 1) * 255).repeat(3)}`;

const isWhite = (tint: string) => {
  const t = channels(tint);
  return t !== null && t.every((v) => v === 255);
};

/**
 * The node with its colors multiplied by `tint`. The parts get the tint as
 * their `tint`, times the tint that they have, in the levels of `partTint`.
 */
export function tintNode(node: DrawNode, tint: string): DrawNode {
  if (isWhite(tint)) return node;
  const m = (c: string) => multiplyColor(c, tint);
  switch (node.type) {
    case 'group':
      return { ...node, children: node.children.map((c) => tintNode(c, tint)) };
    case 'part':
    case 'bent': {
      const t = partTint(node.tint ? m(node.tint) : tint);
      return isWhite(t) ? node : { ...node, tint: t };
    }
    case 'path':
      return {
        ...node,
        ...(node.fill !== undefined && { fill: m(node.fill) }),
        ...(node.stroke !== undefined && { stroke: m(node.stroke) }),
      };
    case 'ellipse':
      return {
        ...node,
        fill:
          typeof node.fill === 'string'
            ? m(node.fill)
            : { ...node.fill, color: m(node.fill.color) },
      };
    case 'text':
      return { ...node, fill: m(node.fill) };
    case 'rect':
      return {
        ...node,
        fill:
          typeof node.fill === 'string'
            ? m(node.fill)
            : {
                ...node.fill,
                stops: node.fill.stops.map((s): GradientStop => ({
                  ...s,
                  color: m(s.color),
                })),
              },
      };
  }
}
