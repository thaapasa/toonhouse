// The parts that bend, such as a sleeve. The browser can't bend a `<use>` of a
// symbol, so the app moves the points of the paths itself on each frame and
// draws the paths, in the colors of the actor.
import type { RoleColors, RolePatterns } from '@toonhouse/model';
import { type DrawNode, multiplyColor } from '@toonhouse/renderer';

import { BENT_UNIT, bentPath, type Curves, parsePath } from './paths.ts';
import { patternTile, tileGrid } from './patterns.ts';

/** The SVG text of each layer of the rig parts, by `layerKey`. */
export type PartSources = Record<string, string>;

/** What the paths of the parts that bend are drawn from. */
export interface PartArt {
  sources: PartSources;
  colors?: RoleColors | undefined;
  patterns?: RolePatterns | undefined;
}

/** A path of a layer. */
interface Shape {
  role: string | undefined;
  curves: Curves;
  fill: string | undefined;
  stroke: string | undefined;
  strokeWidth: number;
  opacity: number;
}

/**
 * A path to draw, in units of `BENT_UNIT`. With `clip`, it shows only inside
 * that path.
 */
export interface BentShape {
  d: string;
  clip?: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
}

type BentNode = Extract<DrawNode, { type: 'bent' }>;

const PATH_TAG = /<path\b([^>]*)>/g;
const attribute = (attrs: string, name: string) =>
  new RegExp(`\\s${name}="([^"]*)"`).exec(attrs)?.[1];
const paint = (v: string | undefined) => (v === 'none' ? undefined : v);

/** The paths of an SVG. A layer that bends can't have other shapes. */
export function readShapes(svg: string): Shape[] {
  return [...svg.matchAll(PATH_TAG)].map(([, attrs = '']): Shape => ({
    role: / class="(?:[^"]* )?c-([^" ]+)/.exec(attrs)?.[1],
    curves: parsePath(attribute(attrs, 'd') ?? ''),
    fill: paint(attribute(attrs, 'fill') ?? '#000000'),
    stroke: paint(attribute(attrs, 'stroke')),
    strokeWidth: Number(attribute(attrs, 'stroke-width') ?? 1),
    opacity: Number(
      attribute(attrs, 'fill-opacity') ?? attribute(attrs, 'opacity') ?? 1,
    ),
  }));
}

// The points of the paths don't depend on the colors, so all the actors of the
// same character share them.
const shapesOf = new WeakMap<PartSources, Map<string, Shape[]>>();

function layerShapes(sources: PartSources, key: string): Shape[] {
  let layers = shapesOf.get(sources);
  if (!layers) shapesOf.set(sources, (layers = new Map()));
  let shapes = layers.get(key);
  if (!shapes) {
    shapes = readShapes(sources[key] ?? '');
    layers.set(key, shapes);
  }
  return shapes;
}

const tiles = new Map<string, { d: Curves; accent?: Curves }>();

/** The shapes of a pattern all over a part, in the pixels of the part. */
function patternCurves(
  pattern: RolePatterns[string],
  { width, height }: BentNode,
) {
  const scale = pattern.scale ?? 1;
  const key = `${pattern.kind} ${scale} ${width} ${height}`;
  let result = tiles.get(key);
  if (!result) {
    const tile = patternTile(pattern.kind);
    const a = (tile.turn * Math.PI) / 180;
    const cos = Math.cos(a) * scale;
    const sin = Math.sin(a) * scale;
    const spread = (d: string): Curves => {
      const one = parsePath(d);
      const box = { x: 0, y: 0, width, height };
      const at = tileGrid(box, tile.size, tile.turn, scale);
      const points = new Float64Array(one.points.length * at.length);
      at.forEach(([x, y], n) => {
        for (let i = 0; i < one.points.length; i += 2) {
          const px = one.points[i]! + x;
          const py = one.points[i + 1]! + y;
          points[n * one.points.length + i] = px * cos - py * sin;
          points[n * one.points.length + i + 1] = px * sin + py * cos;
        }
      });
      return { parts: at.flatMap(() => one.parts), points };
    };
    result = {
      d: spread(tile.d),
      ...(tile.accent && { accent: spread(tile.accent) }),
    };
    tiles.set(key, result);
  }
  return result;
}

/** The paths of a bent layer in their colors, from the back to the front. */
export function bentShapes(
  node: BentNode,
  key: string,
  art: PartArt,
): BentShape[] {
  const { corners, columns } = node;
  const tinted = (c: string) => (node.tint ? multiplyColor(c, node.tint) : c);
  // The width of a line follows the size of the part.
  const scale =
    Math.hypot(
      corners[2 * columns]! - corners[0]!,
      corners[2 * columns + 1]! - corners[1]!,
    ) / node.width;
  return layerShapes(art.sources, key).flatMap((s) => {
    const own = s.role === undefined ? undefined : art.colors?.[s.role];
    const d = bentPath(s.curves, node);
    const pattern =
      s.role !== undefined && s.fill ? art.patterns?.[s.role] : undefined;
    const shape: BentShape = {
      d,
      ...(s.fill && { fill: tinted(own ?? s.fill) }),
      ...(s.stroke && {
        stroke: tinted(own ?? s.stroke),
        strokeWidth: (s.strokeWidth * scale) / BENT_UNIT,
      }),
      ...(s.opacity < 1 && { opacity: s.opacity }),
    };
    if (!pattern) return [shape];
    const curves = patternCurves(pattern, node);
    return [
      shape,
      { d: bentPath(curves.d, node), clip: d, fill: tinted(pattern.color) },
      ...(curves.accent
        ? [
            {
              d: bentPath(curves.accent, node),
              clip: d,
              fill: tinted(pattern.accent ?? pattern.color),
            },
          ]
        : []),
    ];
  });
}
