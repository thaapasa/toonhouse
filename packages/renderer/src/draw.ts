// Turns a rig and a clip frame into a list of things to draw. The output is
// plain data, so that the editor can draw it as SVG and export on a canvas.
import type {
  ClipFrame,
  Face,
  Hand,
  Matrix,
  PartId,
  Pt,
  Rig,
} from '@toonhouse/model';

import { drawBird } from './bird.ts';
import { drawCutout } from './cutout.ts';
import type { HeldProp } from './jointed/arms.ts';
import { drawJointed } from './jointed/index.ts';
import { IDENTITY, multiply } from './math.ts';
import { drawProp } from './prop.ts';
import { drawRabbit } from './rabbit.ts';

/** A shape that clips a group. */
export type ClipShape =
  | { type: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { type: 'path'; d: string };

export interface PathStyle {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  lineCap?: 'round';
  lineJoin?: 'round';
  /** Dash lengths, measured with the whole path as length 1. */
  dash?: readonly number[];
}

/** A color stop of a gradient, at `at` from 0 at the top to 1 at the bottom. */
export interface GradientStop {
  at: number;
  color: string;
  /** 1 if not set. */
  opacity?: number;
}

/** A gradient from the top of a shape to its bottom. */
export interface VerticalGradient {
  type: 'vertical';
  stops: readonly GradientStop[];
}

/**
 * A color that fades from the middle of an ellipse to its edge, such as a soft
 * shadow. `at` goes from 0 in the middle to 1 at the edge.
 */
export interface RadialGradient {
  type: 'radial';
  color: string;
  stops: readonly { at: number; opacity: number }[];
}

export type DrawNode =
  | {
      type: 'group';
      transform?: Matrix;
      /** How much the group covers what is behind it, from 0 to 1. */
      opacity?: number;
      /**
       * The actor that the parts in the group belong to, such as a
       * character on a background. The parts of each actor have their own
       * ids, so a drawing of several actors looks them up by actor.
       */
      actor?: string;
      clip?: ClipShape;
      children: DrawNode[];
    }
  | {
      /** A layer of a part of the rig, drawn in the pixels of the part. */
      type: 'part';
      part: PartId;
      /** The layer, if not the main layer of the part. */
      layer?: string;
      width: number;
      height: number;
      transform: Matrix;
      /**
       * A CSS hex color that the colors of the part are multiplied by, such
       * as the blue of the night. See `tintNode`.
       */
      tint?: string;
    }
  | {
      /**
       * A layer of a part whose paths bend. The grid of `columns` by `rows`
       * cells lies evenly over the box of the part. `corners` says where its
       * corners go, as x and y in turn, row by row. The app moves each point
       * of the paths between the corners around it.
       */
      type: 'bent';
      part: PartId;
      layer?: string;
      width: number;
      height: number;
      columns: number;
      rows: number;
      corners: readonly number[];
      /** As the tint of a part. */
      tint?: string;
    }
  | ({ type: 'path'; d: string } & PathStyle)
  | {
      type: 'ellipse';
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      fill: string | RadialGradient;
      opacity?: number;
    }
  | {
      /** One line of text, with `x` and `y` at the start of its baseline. */
      type: 'text';
      x: number;
      y: number;
      text: string;
      /** The CSS font family. */
      font: string;
      size: number;
      fill: string;
      bold?: boolean;
      italic?: boolean;
      /** Which point of the line `x` is at. */
      anchor: 'start' | 'middle' | 'end';
    }
  | {
      type: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      fill: string | VerticalGradient;
    };

/** The pivot points and the bones of a drawing, for showing the rig in the studio. */
export interface RigOutline {
  pivots: { name: string; at: Pt }[];
  /** Chains of pivot points, drawn as lines. */
  bones: Pt[][];
}

export interface RigDrawing {
  node: DrawNode;
  rigOutline: RigOutline;
  /** Where the props in the hands are, from their own pixels. */
  held?: Partial<Record<Hand, Matrix>>;
}

export interface DrawOptions {
  /** 1 faces right, -1 faces left. */
  facing: 1 | -1;
  /** The talking and the expression of a character, `RESTING_FACE` if not set. */
  face?: Face;
  /** The props in the hands of a jointed character. */
  held?: Partial<Record<Hand, HeldProp>>;
}

/**
 * Draws a character or a prop with its ground point at the origin, in sheet pixels,
 * y down. The frame must come from a clip for the kind of the rig.
 */
export function drawRig(
  rig: Rig,
  frame: ClipFrame,
  options: DrawOptions,
): RigDrawing {
  if (rig.kind === 'cutout' && frame.kind === 'cutout') {
    return drawCutout(rig, frame, options);
  }
  if (rig.kind === 'bird' && frame.kind === 'bird') {
    return drawBird(rig, frame, options);
  }
  if (rig.kind === 'rabbit' && frame.kind === 'rabbit') {
    return drawRabbit(rig, frame, options);
  }
  if (rig.kind === 'jointed' && frame.kind === 'jointed') {
    return drawJointed(rig, frame, options);
  }
  if (rig.kind === 'prop' && frame.kind === 'prop') {
    return drawProp(rig, frame, options);
  }
  throw new Error(`A ${frame.kind} clip does not work on a ${rig.kind} rig`);
}

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The box around the parts of a drawing, or null if it has none. The drawn
 * limbs and the shadow don't count, so this is a little smaller than what
 * shows. The box of a character doesn't count the props that it holds.
 */
export function partBounds(node: DrawNode): Bounds | null {
  const xs: number[] = [];
  const ys: number[] = [];
  const visit = (n: DrawNode, m: Matrix) => {
    if (n.type === 'group') {
      if (n.actor !== undefined) return;
      const g = n.transform ? multiply(m, n.transform) : m;
      n.children.forEach((c) => visit(c, g));
    } else if (n.type === 'part') {
      const t = multiply(m, n.transform);
      for (const [x, y] of [
        [0, 0],
        [n.width, 0],
        [0, n.height],
        [n.width, n.height],
      ] as const) {
        xs.push(t[0] * x + t[2] * y + t[4]);
        ys.push(t[1] * x + t[3] * y + t[5]);
      }
    } else if (n.type === 'bent') {
      for (let i = 0; i < n.corners.length; i += 2) {
        const x = n.corners[i]!;
        const y = n.corners[i + 1]!;
        xs.push(m[0] * x + m[2] * y + m[4]);
        ys.push(m[1] * x + m[3] * y + m[5]);
      }
    }
  };
  visit(node, IDENTITY);
  if (xs.length === 0) return null;
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}
