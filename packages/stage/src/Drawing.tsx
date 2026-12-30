import type { Matrix, PartId } from '@toonhouse/model';
import type {
  ClipShape,
  DrawNode,
  RadialGradient,
  VerticalGradient,
} from '@toonhouse/renderer';
import type { CSSProperties, ReactNode } from 'react';

import { bentShapes, type PartArt } from './bent.ts';
import { BENT_UNIT } from './paths.ts';

const matrix = (m: Matrix | undefined) =>
  m
    ? `matrix(${m.map((v) => Math.round(v * 10000) / 10000).join(' ')})`
    : undefined;

/**
 * The key of a layer in `PartSources`: the part id for the main layer, and
 * `part.layer` for the other layers.
 */
export const layerKey = (part: PartId, layer?: string) =>
  layer === undefined ? part : `${part}.${layer}`;

/** The id of the `<symbol>` of a layer of a rig part, made by `PartSymbols`. */
export const partId = (prefix: string, part: PartId, layer?: string) =>
  `${prefix}-${layerKey(part, layer)}`;

const TINT_HEX = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;
const unit = (h: string) => Math.round((parseInt(h, 16) / 255) * 1000) / 1000;

/**
 * The custom properties that multiply the colors of a part by `tint`, which
 * the symbols of `PartSymbols` read.
 */
function tintStyle(tint: string | undefined): CSSProperties | undefined {
  const m = tint ? TINT_HEX.exec(tint) : null;
  if (!m) return undefined;
  return {
    '--tr': unit(m[1]!),
    '--tg': unit(m[2]!),
    '--tb': unit(m[3]!),
  } as CSSProperties;
}

/**
 * The prefix of the part symbols of an actor in a drawing of several actors,
 * such as a scene. See the `actor` of a group node.
 */
export const actorPrefix = (prefix: string, actor: string) =>
  `${prefix}-${actor}`;

// The renderer wraps the lines with the widths of single letters, so kerning
// and ligatures are off. The contextual alternates stay on, since a font
// whose letters join needs them for the joins.
const TEXT_STYLE = {
  fontKerning: 'none',
  fontVariantLigatures: 'no-common-ligatures no-discretionary-ligatures',
  whiteSpace: 'pre',
} as const;

function clipShape(shape: ClipShape) {
  return shape.type === 'ellipse' ? (
    <ellipse cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} />
  ) : (
    <path d={shape.d} />
  );
}

function gradient(id: string, fill: VerticalGradient) {
  return (
    <linearGradient id={id} x1={0} y1={0} x2={0} y2={1}>
      {fill.stops.map((s, i) => (
        <stop
          key={i}
          offset={s.at}
          stopColor={s.color}
          stopOpacity={s.opacity}
        />
      ))}
    </linearGradient>
  );
}

function radial(id: string, fill: RadialGradient) {
  return (
    <radialGradient id={id}>
      {fill.stops.map((s, i) => (
        <stop
          key={i}
          offset={s.at}
          stopColor={fill.color}
          stopOpacity={s.opacity}
        />
      ))}
    </radialGradient>
  );
}

/** What the drawing gets the parts that bend from. */
interface Art {
  /** The prefix of the whole drawing. An actor in the hand of another has it. */
  root: string;
  own: PartArt | undefined;
  actors: ReadonlyMap<string, PartArt> | undefined;
}

function render(
  node: DrawNode,
  prefix: string,
  key: string,
  art: Art,
): ReactNode {
  switch (node.type) {
    case 'group': {
      const clipId = node.clip ? `${prefix}-clip-${key}` : undefined;
      const inner =
        node.actor === undefined ? prefix : actorPrefix(art.root, node.actor);
      const innerArt =
        node.actor === undefined
          ? art
          : { ...art, own: art.actors?.get(node.actor) };
      const children = node.children.map((c, i) =>
        render(c, inner, `${key}-${i}`, innerArt),
      );
      const clipped = clipId ? (
        <g clipPath={`url(#${clipId})`}>{children}</g>
      ) : (
        children
      );
      return (
        <g
          key={key}
          data-actor={node.actor}
          transform={matrix(node.transform)}
          opacity={node.opacity}
        >
          {node.clip && <clipPath id={clipId}>{clipShape(node.clip)}</clipPath>}
          {clipped}
        </g>
      );
    }
    case 'part':
      return (
        <use
          key={key}
          href={`#${partId(prefix, node.part, node.layer)}`}
          style={tintStyle(node.tint)}
          width={node.width}
          height={node.height}
          transform={matrix(node.transform)}
        />
      );
    case 'bent': {
      if (!art.own) return null;
      const shapes = bentShapes(node, layerKey(node.part, node.layer), art.own);
      return (
        <g key={key} transform={`scale(${BENT_UNIT})`}>
          {shapes.map((s, i) => {
            const path = (
              <path
                key={i}
                d={s.d}
                fill={s.fill ?? 'none'}
                stroke={s.stroke}
                strokeWidth={s.strokeWidth}
                opacity={s.opacity}
              />
            );
            if (!s.clip) return path;
            const id = `${prefix}-clip-${key}-${i}`;
            return (
              <g key={i} clipPath={`url(#${id})`}>
                <clipPath id={id}>
                  <path d={s.clip} />
                </clipPath>
                {path}
              </g>
            );
          })}
        </g>
      );
    }
    case 'path':
      return (
        <path
          key={key}
          d={node.d}
          fill={node.fill ?? 'none'}
          stroke={node.stroke}
          strokeWidth={node.strokeWidth}
          strokeLinecap={node.lineCap}
          strokeLinejoin={node.lineJoin}
          pathLength={node.dash ? 1 : undefined}
          strokeDasharray={node.dash?.join(' ')}
        />
      );
    case 'ellipse': {
      const id = `${prefix}-fill-${key}`;
      const ellipse = (fill: string) => (
        <ellipse
          key={key}
          cx={node.cx}
          cy={node.cy}
          rx={node.rx}
          ry={node.ry}
          fill={fill}
          opacity={node.opacity}
        />
      );
      return typeof node.fill === 'string' ? (
        ellipse(node.fill)
      ) : (
        <g key={key}>
          {radial(id, node.fill)}
          {ellipse(`url(#${id})`)}
        </g>
      );
    }
    case 'text':
      return (
        <text
          key={key}
          x={node.x}
          y={node.y}
          fontFamily={node.font}
          fontSize={node.size}
          fontWeight={node.bold ? 'bold' : undefined}
          fontStyle={node.italic ? 'italic' : undefined}
          fill={node.fill}
          textAnchor={node.anchor}
          style={TEXT_STYLE}
        >
          {node.text}
        </text>
      );
    case 'rect': {
      if (typeof node.fill === 'string') {
        return (
          <rect
            key={key}
            x={node.x}
            y={node.y}
            width={node.width}
            height={node.height}
            fill={node.fill}
          />
        );
      }
      const id = `${prefix}-fill-${key}`;
      return (
        <g key={key}>
          {gradient(id, node.fill)}
          <rect
            x={node.x}
            y={node.y}
            width={node.width}
            height={node.height}
            fill={`url(#${id})`}
          />
        </g>
      );
    }
  }
}

export interface DrawingProps {
  node: DrawNode;
  /**
   * The prefix of the part symbols, as given to `PartSymbols`. It also keeps
   * the clip path ids apart when a page has several drawings. The parts of
   * an actor in the drawing use `actorPrefix`.
   */
  prefix: string;
  /**
   * The start of the clip path ids after the prefix. Two drawings that use
   * the same part symbols need different ones.
   */
  idKey?: string;
  /**
   * The SVG texts and the colors of the drawn character. The parts that bend
   * need them, and they don't show without them. `PartSymbols` gets the same.
   */
  art?: PartArt | undefined;
  /** The same for each actor of a scene, by the actor id. */
  actorArt?: ReadonlyMap<string, PartArt> | undefined;
}

/** Draws renderer output as SVG elements, for use inside an `<svg>`. */
export function Drawing({
  node,
  prefix,
  idKey = 'n',
  art,
  actorArt,
}: DrawingProps) {
  return (
    <>
      {render(node, prefix, idKey, {
        root: prefix,
        own: art,
        actors: actorArt,
      })}
    </>
  );
}
