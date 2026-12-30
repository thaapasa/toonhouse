// The math of the parts that bend: a limb or a cloth that hangs down and turns
// smoothly at its joints, and the grid that moves the points of a drawing.
import type { PartId, Pt, RigPart } from '@toonhouse/model';

import type { DrawNode } from '../draw.ts';
import { add, clamp, lerp, rotate, smoothstep } from '../math.ts';

/** The direction of a limb that hangs down, turned by `a`. */
const down = (a: number, length: number): Pt => ({
  x: -Math.sin(a) * length,
  y: Math.cos(a) * length,
});

/** A joint of a bend: the angle changes to `angle` around the length `at`. */
export interface Joint {
  at: number;
  angle: number;
  /** Half the length that the bend takes. */
  soft: number;
}

/** The length of the straight pieces that a bend is made of. */
const STEP = 3;

/**
 * A limb that hangs down from the origin and bends smoothly at its joints. A
 * point of the limb is a length `v` along it and an offset `u` across it, with
 * +u to the front. The limb keeps its width through the bend, as a sleeve does.
 */
export class Bend {
  private readonly points: Pt[] = [];
  private readonly first: number;
  private readonly start: number;
  private readonly joints: readonly Joint[];

  /** The limb goes from the length `from`, 0 or negative, to `to`. */
  constructor(
    start: number,
    joints: readonly Joint[],
    from: number,
    to: number,
  ) {
    this.start = start;
    this.joints = joints;
    this.first = Math.min(0, Math.floor(from / STEP));
    const last = Math.max(1, Math.ceil(to / STEP));
    let p: Pt = { x: 0, y: 0 };
    for (let i = 0; i <= last; i++) {
      this.points[i - this.first] = p;
      p = add(p, down(this.angleAt((i + 0.5) * STEP), STEP));
    }
    p = { x: 0, y: 0 };
    for (let i = -1; i >= this.first; i--) {
      p = add(p, down(this.angleAt((i + 0.5) * STEP), -STEP));
      this.points[i - this.first] = p;
    }
  }

  angleAt(v: number): number {
    let a = this.start;
    let before = this.start;
    for (const j of this.joints) {
      a += (j.angle - before) * smoothstep(j.at - j.soft, j.at + j.soft, v);
      before = j.angle;
    }
    return a;
  }

  /**
   * The offset `u`, or less on the inner side of a tight bend. Points farther
   * in than the center of the bend would cross each other, so a wide cloth
   * gathers into a crease there instead.
   */
  gathered(u: number, v: number): number {
    let out = u;
    let before = this.start;
    for (const j of this.joints) {
      // The turn for each pixel in the middle of the joint, where it is most.
      const turn = (0.75 * (j.angle - before)) / j.soft;
      before = j.angle;
      if (u * turn >= 0) continue;
      const room = 0.98 / Math.abs(turn);
      const part = Math.abs(u) / room;
      // Most of it stays as it is, and the rest gets closer and closer.
      if (part <= 0.7) continue;
      const limited =
        Math.sign(u) * room * (0.7 + 0.3 * Math.tanh((part - 0.7) / 0.3));
      const away = Math.abs(v - j.at) / j.soft;
      const near = lerp(limited, u, smoothstep(0.5, 1.5, away));
      if (Math.abs(near) < Math.abs(out)) out = near;
    }
    return out;
  }

  at(u: number, v: number): Pt {
    const f = v / STEP - this.first;
    const i = clamp(Math.floor(f), 0, this.points.length - 2);
    const p = this.points[i]!;
    const q = this.points[i + 1]!;
    const across = rotate({ x: u, y: 0 }, this.angleAt(v));
    return {
      x: lerp(p.x, q.x, f - i) + across.x,
      y: lerp(p.y, q.y, f - i) + across.y,
    };
  }
}

/** The value at `y` of a line through points that are sorted by `y`. */
export function xAt(points: readonly Pt[], y: number): number {
  const next = points.findIndex((p) => p.y > y);
  if (next === 0) return points[0]!.x;
  if (next === -1) return points.at(-1)!.x;
  const a = points[next - 1]!;
  const b = points[next]!;
  return lerp(a.x, b.x, (y - a.y) / (b.y - a.y));
}

const round = (v: number) => Math.round(v * 100) / 100;

/**
 * A layer of a part whose points `place` moves. The function runs only for
 * the corners of a grid of `columns` by `rows` cells over the part, and the app
 * moves the points of the paths between them.
 */
export function bentNode(
  id: PartId,
  part: RigPart,
  place: (p: Pt) => Pt,
  columns: number,
  rows: number,
  layer?: string,
): DrawNode {
  const corners: number[] = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= columns; c++) {
      const p = place({
        x: (part.width * c) / columns,
        y: (part.height * r) / rows,
      });
      corners.push(round(p.x), round(p.y));
    }
  }
  return {
    type: 'bent',
    part: id,
    ...(layer === undefined ? {} : { layer }),
    width: part.width,
    height: part.height,
    columns,
    rows,
    corners,
  };
}
