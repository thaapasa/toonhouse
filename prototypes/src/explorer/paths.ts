import type { Colors } from './colors.ts';
import type { Pt } from './math.ts';

/** One path of an SVG. Every segment is a cubic curve. */
interface Shape {
  role: string;
  color: string;
  opacity: number;
  /** For each closed part: how many curves it has. */
  parts: number[];
  /** For each part: the start, and then three points for each curve. */
  points: Float32Array;
}

/** Curves longer than this are split, so that they can follow a bend. */
const LONGEST = 40;

/** Loads an SVG with the commands `M`, `C`, `c`, `L`, `l` and `z`. */
export async function loadShapes(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const svg = new DOMParser().parseFromString(
    await response.text(),
    'image/svg+xml',
  ).documentElement;
  const [, , width, height] = svg
    .getAttribute('viewBox')!
    .split(' ')
    .map(Number);
  const shapes = [...svg.querySelectorAll('path')].map((path): Shape => ({
    role: path.getAttribute('class')!.replace('c-', ''),
    color: path.getAttribute('fill')!,
    opacity: Number(path.getAttribute('fill-opacity') ?? 1),
    ...parse(path.getAttribute('d')!),
  }));
  return { shapes, width: width!, height: height! };
}

function parse(d: string): Pick<Shape, 'parts' | 'points'> {
  const parts: number[] = [];
  const points: number[] = [];
  let at: Pt = { x: 0, y: 0 };
  const curveTo = (a: Pt, b: Pt, c: Pt) => {
    const length =
      Math.hypot(a.x - at.x, a.y - at.y) +
      Math.hypot(b.x - a.x, b.y - a.y) +
      Math.hypot(c.x - b.x, c.y - b.y);
    if (length > LONGEST) {
      // De Casteljau: the two halves together are the same curve.
      const mid = (p: Pt, q: Pt) => ({
        x: (p.x + q.x) / 2,
        y: (p.y + q.y) / 2,
      });
      const [p, q, r] = [mid(at, a), mid(a, b), mid(b, c)];
      const [s, t] = [mid(p, q), mid(q, r)];
      curveTo(p, s, mid(s, t));
      curveTo(t, r, c);
      return;
    }
    points.push(a.x, a.y, b.x, b.y, c.x, c.y);
    parts[parts.length - 1]!++;
    at = c;
  };
  for (const [, command, text] of d.matchAll(/([MCcLlz])([^MCcLlzZ]*)/gi)) {
    const v = (text!.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
    if (command === 'M') {
      at = { x: v[0]!, y: v[1]! };
      points.push(at.x, at.y);
      parts.push(0);
      continue;
    }
    const relative = command === 'c' || command === 'l';
    const size = command!.toLowerCase() === 'c' ? 6 : 2;
    for (let i = 0; i + size <= v.length; i += size) {
      const from = relative ? at : { x: 0, y: 0 };
      const p = (k: number): Pt => ({
        x: from.x + v[i + k]!,
        y: from.y + v[i + k + 1]!,
      });
      if (size === 6) curveTo(p(0), p(2), p(4));
      else {
        const [a, b] = [at, p(0)];
        const part = (u: number) => ({
          x: a.x + (b.x - a.x) * u,
          y: a.y + (b.y - a.y) * u,
        });
        curveTo(part(1 / 3), part(2 / 3), b);
      }
    }
  }
  return { parts, points: new Float32Array(points) };
}

/**
 * A drawing that a function can bend. The function runs only for the corners of
 * a grid, and the points of the paths follow the corners around them, because
 * the function is too slow for the 10,000 or so points of a piece.
 */
export class Sheet {
  private readonly shapes: Shape[];
  private readonly corners: Pt[] = [];
  private readonly columns: number;
  private readonly cell: number;
  /** The moved corners, as x and y in turn. */
  private readonly moved: Float32Array;

  private constructor(
    drawing: Awaited<ReturnType<typeof loadShapes>>,
    cell: number,
  ) {
    this.shapes = drawing.shapes;
    this.cell = cell;
    // Paths can reach a little past the frame.
    this.columns = Math.ceil(drawing.width / cell) + 3;
    const rows = Math.ceil(drawing.height / cell) + 3;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < this.columns; c++) {
        this.corners.push({ x: (c - 1) * cell, y: (r - 1) * cell });
      }
    }
    this.moved = new Float32Array(this.corners.length * 2);
  }

  static async load(url: string, cell: number) {
    return new Sheet(await loadShapes(url), cell);
  }

  /** Draws the paths with each point where `place` moves it. */
  draw(
    g: CanvasRenderingContext2D,
    place: (p: Pt) => Pt,
    colors: Colors,
    far = false,
  ) {
    this.corners.forEach((corner, i) => {
      const p = place(corner);
      this.moved[2 * i] = p.x;
      this.moved[2 * i + 1] = p.y;
    });
    for (const shape of this.shapes) {
      g.beginPath();
      this.trace(g, shape);
      g.fillStyle = colors.of(shape.role, shape.color, far);
      g.globalAlpha = shape.opacity;
      g.fill();
    }
    g.globalAlpha = 1;
  }

  private trace(g: CanvasRenderingContext2D, { parts, points }: Shape) {
    const { moved, columns, cell } = this;
    let i = 0;
    let x = 0;
    let y = 0;
    const next = () => {
      const u = points[i++]! / cell + 1;
      const v = points[i++]! / cell + 1;
      const c = Math.floor(u);
      const r = Math.floor(v);
      const s = u - c;
      const t = v - r;
      const k = 2 * (r * columns + c);
      const below = k + 2 * columns;
      const a = (1 - s) * (1 - t);
      const b = s * (1 - t);
      const d = (1 - s) * t;
      const e = s * t;
      x =
        a * moved[k]! +
        b * moved[k + 2]! +
        d * moved[below]! +
        e * moved[below + 2]!;
      y =
        a * moved[k + 1]! +
        b * moved[k + 3]! +
        d * moved[below + 1]! +
        e * moved[below + 3]!;
    };
    for (const curves of parts) {
      next();
      g.moveTo(x, y);
      for (let n = 0; n < curves; n++) {
        next();
        const [ax, ay] = [x, y];
        next();
        const [bx, by] = [x, y];
        next();
        g.bezierCurveTo(ax, ay, bx, by, x, y);
      }
      g.closePath();
    }
  }
}
