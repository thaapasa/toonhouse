import type { RoleColors, RolePatterns } from '@toonhouse/model';
import { useMemo } from 'react';

import { type Box, patternTile, tileGrid } from './patterns.ts';

/** The SVG text of each layer of the rig parts, by `layerKey`. */
export type PartSources = Record<string, string>;

interface ParsedPart {
  id: string;
  viewBox: string;
  content: string;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const ROLE_CLASS = /^c-(.+)$/;

const roleOf = (el: Element, has: (role: string) => boolean) =>
  [...el.classList]
    .map((c) => ROLE_CLASS.exec(c)?.[1])
    .find((r) => r !== undefined && has(r));

/**
 * Paints each path that has the class of a role in `colors`. A path has a
 * fill or a stroke, and the color goes to the one that it has.
 */
function recolor(svg: Element, colors: RoleColors) {
  for (const el of svg.querySelectorAll('[class]')) {
    const role = roleOf(el, (r) => colors[r] !== undefined);
    if (role === undefined) continue;
    const color = colors[role]!;
    const stroke = el.getAttribute('stroke');
    if (stroke && stroke !== 'none') el.setAttribute('stroke', color);
    if (el.getAttribute('fill') !== 'none') el.setAttribute('fill', color);
  }
}

/** The elements that a `<clipPath>` can hold. */
const SHAPES = new Set([
  'path',
  'rect',
  'circle',
  'ellipse',
  'polygon',
  'polyline',
]);

/** The `viewBox` of an SVG, or its size if it has none. */
function viewBoxOf(svg: Element): Box {
  const [x = 0, y = 0, width = 0, height = 0] = (
    svg.getAttribute('viewBox') ?? ''
  )
    .split(/[\s,]+/)
    .filter((v) => v !== '')
    .map(Number);
  if (width > 0 && height > 0) return { x, y, width, height };
  return {
    x: 0,
    y: 0,
    width: Number.parseFloat(svg.getAttribute('width') ?? '') || 0,
    height: Number.parseFloat(svg.getAttribute('height') ?? '') || 0,
  };
}

/**
 * The tiles of a pattern over the whole part, as a group with the id `id`.
 * The group holds one tile and `<use>`s of it, so the tiles are drawn shapes
 * in the copy of the part that a `<use>` draws, and get the tint of the part.
 * A `<pattern>` would not: the browser takes the pattern from the symbol in
 * the `<defs>`, which has no tint.
 */
function patternTiles(
  doc: Document,
  id: string,
  pattern: RolePatterns[string],
  view: Box,
): Element[] {
  const tile = patternTile(pattern.kind);
  const scale = pattern.scale ?? 1;
  const one = doc.createElementNS(SVG_NS, 'g');
  one.setAttribute('id', `${id}-tile`);
  const layers = [
    { d: tile.d, fill: pattern.color },
    ...(tile.accent
      ? [{ d: tile.accent, fill: pattern.accent ?? pattern.color }]
      : []),
  ];
  for (const layer of layers) {
    const shapes = doc.createElementNS(SVG_NS, 'path');
    shapes.setAttribute('d', layer.d);
    shapes.setAttribute('fill', layer.fill);
    one.append(shapes);
  }
  const all = doc.createElementNS(SVG_NS, 'g');
  all.setAttribute('id', id);
  all.setAttribute('transform', `rotate(${tile.turn}) scale(${scale})`);
  for (const [x, y] of tileGrid(view, tile.size, tile.turn, scale)) {
    const use = doc.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', `#${id}-tile`);
    use.setAttribute('x', String(x));
    use.setAttribute('y', String(y));
    all.append(use);
  }
  return [one, all];
}

/**
 * Draws a pattern over each filled shape of a role in `patterns`: the tiles
 * of the pattern, clipped to the shape, right after the shape, so that the
 * lines drawn after it stay on top. `id` keeps the ids of the layers apart.
 */
function addPatterns(svg: Element, patterns: RolePatterns, id: string) {
  const doc = svg.ownerDocument;
  const view = viewBoxOf(svg);
  const made = new Set<string>();
  let defs: Element | null = null;
  let clips = 0;
  for (const el of [...svg.querySelectorAll('[class]')]) {
    const role = roleOf(el, (r) => patterns[r] !== undefined);
    if (role === undefined || el.getAttribute('fill') === 'none') continue;
    if (!SHAPES.has(el.localName)) continue;
    if (!defs) {
      defs = doc.createElementNS(SVG_NS, 'defs');
      svg.prepend(defs);
    }
    const tilesId = `${id}-pattern-${role}`;
    if (!made.has(role)) {
      made.add(role);
      defs.append(...patternTiles(doc, tilesId, patterns[role]!, view));
    }
    // The clip is only the outline, so it doesn't need the tint.
    const clipId = `${id}-pattern-clip-${clips++}`;
    const clip = doc.createElementNS(SVG_NS, 'clipPath');
    clip.setAttribute('id', clipId);
    const outline = el.cloneNode() as Element;
    for (const attr of ['class', 'transform', 'fill', 'stroke', 'style']) {
      outline.removeAttribute(attr);
    }
    const rule = el.getAttribute('fill-rule');
    if (rule) outline.setAttribute('clip-rule', rule);
    clip.append(outline);
    defs.append(clip);
    const over = doc.createElementNS(SVG_NS, 'g');
    const transform = el.getAttribute('transform');
    if (transform) over.setAttribute('transform', transform);
    over.setAttribute('clip-path', `url(#${clipId})`);
    const tiles = doc.createElementNS(SVG_NS, 'use');
    tiles.setAttribute('href', `#${tilesId}`);
    over.append(tiles);
    el.after(over);
  }
}

function parse(
  prefix: string,
  sources: PartSources,
  colors: RoleColors | undefined,
  patterns: RolePatterns | undefined,
): ParsedPart[] {
  const parser = new DOMParser();
  return Object.entries(sources).map(([key, text]) => {
    const svg = parser.parseFromString(text, 'image/svg+xml').documentElement;
    const id = `${prefix}-${key}`;
    if (colors) recolor(svg, colors);
    if (patterns) addPatterns(svg, patterns, id);
    return {
      id,
      viewBox: svg.getAttribute('viewBox') ?? '',
      content: tintableContent(svg.innerHTML),
    };
  });
}

/**
 * The colors that a tint multiplies. The asset SVGs write their colors as
 * hex in these attributes, and so do the recoloring and the patterns here.
 * The stops of a gradient don't get the tint, as the browser takes a gradient
 * from the symbol in the `<defs>`, which has no tint, just like a pattern.
 */
const COLOR_ATTR = /\s(fill|stroke)="(#[0-9a-fA-F]{3,8})"/g;
const STYLE_ATTR = /\sstyle="([^"]*)"/;
const START_TAG = /<([a-zA-Z][\w:-]*)(\s[^>]*?)?(\/?)>/g;

/** A CSS color: `color` multiplied by the tint of the `<use>` of the part. */
const tintedColor = (color: string) =>
  `rgb(from ${color} calc(r * var(--tr, 1)) calc(g * var(--tg, 1)) calc(b * var(--tb, 1)) / alpha)`;

/**
 * The content of a symbol with its hex colors moved into the `style`, where
 * they are multiplied by the tint that the `<use>` of the part sets in
 * `--tr`, `--tg` and `--tb`. The custom properties inherit into the copy of
 * the symbol that the `<use>` draws, so a change of the tint only styles the
 * copy again. Making a tinted copy of each symbol instead made Safari parse
 * and draw all the parts again on each step of a dusk.
 */
export const tintableContent = (content: string) =>
  content.replace(START_TAG, (tag, name: string, attrs = '', end: string) => {
    const colors: string[] = [];
    let rest = (attrs as string).replace(
      COLOR_ATTR,
      (_, attr: string, color: string) => {
        colors.push(`${attr}:${tintedColor(color)}`);
        return '';
      },
    );
    if (colors.length === 0) return tag;
    const style = STYLE_ATTR.exec(rest);
    if (style) rest = rest.replace(STYLE_ATTR, '');
    const css = [...(style ? [style[1]!.replace(/;\s*$/, '')] : []), ...colors]
      .filter((d) => d !== '')
      .join(';');
    return `<${name}${rest} style="${css}"${end}>`;
  });

export interface PartSymbolsProps {
  prefix: string;
  /** The SVG text of each layer. The files come from the repo, not from users. */
  sources: PartSources;
  /** The colors of the color roles, if not the colors of the drawings. */
  colors?: RoleColors;
  /** Patterns to draw over the color roles, such as stars on a robe. */
  patterns?: RolePatterns;
}

/** Defines the rig parts as `<symbol>`s, for use inside an `<svg>`. */
export function PartSymbols({
  prefix,
  sources,
  colors,
  patterns,
}: PartSymbolsProps) {
  const parts = useMemo(
    () => parse(prefix, sources, colors, patterns),
    [prefix, sources, colors, patterns],
  );
  return (
    <defs>
      {parts.map((p) => (
        <symbol
          key={p.id}
          id={p.id}
          viewBox={p.viewBox}
          dangerouslySetInnerHTML={{ __html: p.content }}
        />
      ))}
    </defs>
  );
}
