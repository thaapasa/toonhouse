// SVG path data as cubic curves, so that the points of a drawing can move.

/** The closed or open lines of a path. */
export interface Curves {
  /** For each line: how many curves it has, and whether it is closed. */
  parts: { curves: number; closed: boolean }[];
  /** For each line: the start, and then three points for each curve, as x, y. */
  points: Float64Array;
}

/** Curves longer than this are split, so that they can follow a bend. */
const LONGEST = 48;

const TOKEN = /([a-zA-Z])|(-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/g;
/** How many numbers each command takes. */
const SIZES: Record<string, number> = {
  M: 2,
  L: 2,
  H: 1,
  V: 1,
  C: 6,
  S: 4,
  Q: 4,
  T: 2,
  A: 7,
  Z: 0,
};

/**
 * Reads path data. An arc must be a part of a circle, as in the patterns.
 * Throws on a command that it doesn't know.
 */
export function parsePath(d: string): Curves {
  const parts: Curves['parts'] = [];
  const points: number[] = [];
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  // The last control point, for the commands that mirror it.
  let lastX = 0;
  let lastY = 0;
  let last = '';

  const curve = (
    ax: number,
    ay: number,
    bx: number,
    by: number,
    cx: number,
    cy: number,
  ) => {
    const length =
      Math.hypot(ax - x, ay - y) +
      Math.hypot(bx - ax, by - ay) +
      Math.hypot(cx - bx, cy - by);
    if (length > LONGEST) {
      // De Casteljau: the two halves together are the same curve.
      const px = (x + ax) / 2;
      const py = (y + ay) / 2;
      const qx = (ax + bx) / 2;
      const qy = (ay + by) / 2;
      const rx = (bx + cx) / 2;
      const ry = (by + cy) / 2;
      const sx = (px + qx) / 2;
      const sy = (py + qy) / 2;
      const tx = (qx + rx) / 2;
      const ty = (qy + ry) / 2;
      curve(px, py, sx, sy, (sx + tx) / 2, (sy + ty) / 2);
      curve(tx, ty, rx, ry, cx, cy);
      return;
    }
    points.push(ax, ay, bx, by, cx, cy);
    parts.at(-1)!.curves++;
    x = cx;
    y = cy;
  };
  const line = (bx: number, by: number) =>
    curve(
      x + (bx - x) / 3,
      y + (by - y) / 3,
      x + ((bx - x) * 2) / 3,
      y + ((by - y) * 2) / 3,
      bx,
      by,
    );
  const quad = (cx: number, cy: number, bx: number, by: number) =>
    curve(
      x + ((cx - x) * 2) / 3,
      y + ((cy - y) * 2) / 3,
      bx + ((cx - bx) * 2) / 3,
      by + ((cy - by) * 2) / 3,
      bx,
      by,
    );
  const arc = (
    r: number,
    large: boolean,
    sweep: boolean,
    bx: number,
    by: number,
  ) => {
    const half = Math.hypot(bx - x, by - y) / 2;
    if (half === 0) return;
    const radius = Math.max(r, half);
    const side =
      (large === sweep ? -1 : 1) * Math.sqrt(radius ** 2 - half ** 2);
    const cx = (x + bx) / 2 - (side * (by - y)) / (2 * half);
    const cy = (y + by) / 2 + (side * (bx - x)) / (2 * half);
    const from = Math.atan2(y - cy, x - cx);
    let turn = Math.atan2(by - cy, bx - cx) - from;
    if (sweep && turn <= 0) turn += 2 * Math.PI;
    if (!sweep && turn >= 0) turn -= 2 * Math.PI;
    const n = Math.ceil(Math.abs(turn) / (Math.PI / 2) - 1e-6);
    const k = (4 / 3) * Math.tan(turn / n / 4) * radius;
    for (let i = 0; i < n; i++) {
      const a = from + (turn * i) / n;
      const b = from + (turn * (i + 1)) / n;
      const ex = cx + radius * Math.cos(b);
      const ey = cy + radius * Math.sin(b);
      curve(
        x - k * Math.sin(a),
        y + k * Math.cos(a),
        ex + k * Math.sin(b),
        ey - k * Math.cos(b),
        ex,
        ey,
      );
    }
  };
  const run = (command: string, v: readonly number[]) => {
    const rel = command === command.toLowerCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    const c = command.toUpperCase();
    // Every drawing command after a `Z` starts a new line where the last began.
    if (
      c !== 'M' &&
      c !== 'Z' &&
      (parts.length === 0 || parts.at(-1)!.closed)
    ) {
      parts.push({ curves: 0, closed: false });
      points.push(x, y);
    }
    const mirrored = (after: string) =>
      after.includes(last) ? [2 * x - lastX, 2 * y - lastY] : [x, y];
    switch (c) {
      case 'M':
        x = startX = ox + v[0]!;
        y = startY = oy + v[1]!;
        points.push(x, y);
        parts.push({ curves: 0, closed: false });
        break;
      case 'L':
        line(ox + v[0]!, oy + v[1]!);
        break;
      case 'H':
        line(ox + v[0]!, y);
        break;
      case 'V':
        line(x, oy + v[0]!);
        break;
      case 'C':
        lastX = ox + v[2]!;
        lastY = oy + v[3]!;
        curve(ox + v[0]!, oy + v[1]!, lastX, lastY, ox + v[4]!, oy + v[5]!);
        break;
      case 'S': {
        const [ax, ay] = mirrored('CS');
        lastX = ox + v[0]!;
        lastY = oy + v[1]!;
        curve(ax!, ay!, lastX, lastY, ox + v[2]!, oy + v[3]!);
        break;
      }
      case 'Q':
        lastX = ox + v[0]!;
        lastY = oy + v[1]!;
        quad(lastX, lastY, ox + v[2]!, oy + v[3]!);
        break;
      case 'T':
        [lastX, lastY] = mirrored('QT') as [number, number];
        quad(lastX, lastY, ox + v[0]!, oy + v[1]!);
        break;
      case 'A':
        if (v[0] !== v[1]) throw new Error(`Not a circle: ${d}`);
        arc(v[0]!, v[3] === 1, v[4] === 1, ox + v[5]!, oy + v[6]!);
        break;
      case 'Z':
        if (parts.length > 0) parts.at(-1)!.closed = true;
        x = startX;
        y = startY;
        break;
    }
    last = c;
  };

  let command = '';
  let values: number[] = [];
  for (const [, letter, number] of d.matchAll(TOKEN)) {
    if (letter) {
      if (SIZES[letter.toUpperCase()] === undefined)
        throw new Error(`Unknown command ${letter} in ${d}`);
      command = letter;
      values = [];
      if (letter === 'z' || letter === 'Z') run(letter, values);
      continue;
    }
    values.push(Number(number));
    if (values.length === SIZES[command.toUpperCase()]) {
      run(command, values);
      values = [];
      // The pairs after a move are lines.
      if (command === 'M') command = 'L';
      if (command === 'm') command = 'l';
    }
  }
  return { parts, points: Float64Array.from(points) };
}

/** A grid over the box of a part, and where its corners go. */
export interface Grid {
  width: number;
  height: number;
  columns: number;
  rows: number;
  corners: readonly number[];
}

/** The unit of the path data from `bentPath`, in the units of the grid. */
export const BENT_UNIT = 0.1;

/** Where the points of some curves are in a grid, which stays the same. */
interface Weights {
  columns: number;
  rows: number;
  /** For each point, the index of the corner before it in `Grid.corners`. */
  cells: Uint32Array;
  /** For each point, how much each of the four corners around it counts. */
  parts: Float64Array;
}

const weightsOf = new WeakMap<Curves, Weights>();

function gridWeights(curves: Curves, g: Grid): Weights {
  const old = weightsOf.get(curves);
  const { columns, rows } = g;
  if (old?.columns === columns && old.rows === rows) return old;
  const { points } = curves;
  const count = points.length / 2;
  const cells = new Uint32Array(count);
  const parts = new Float64Array(4 * count);
  for (let i = 0; i < count; i++) {
    const u = (points[2 * i]! * columns) / g.width;
    const v = (points[2 * i + 1]! * rows) / g.height;
    const c = Math.min(Math.max(Math.floor(u), 0), columns - 1);
    const r = Math.min(Math.max(Math.floor(v), 0), rows - 1);
    const s = u - c;
    const t = v - r;
    cells[i] = 2 * (r * (columns + 1) + c);
    parts[4 * i] = (1 - s) * (1 - t);
    parts[4 * i + 1] = s * (1 - t);
    parts[4 * i + 2] = (1 - s) * t;
    parts[4 * i + 3] = s * t;
  }
  const result = { columns, rows, cells, parts };
  weightsOf.set(curves, result);
  return result;
}

/** The texts of the small numbers, since most points are near the last one. */
const SMALL = 1000;
const TEXTS = Array.from({ length: 2 * SMALL + 1 }, (_, i) => `${i - SMALL} `);
const text = (n: number) =>
  n >= -SMALL && n <= SMALL ? TEXTS[n + SMALL]! : `${n} `;

/**
 * The path data with each point moved by the grid, in whole numbers of
 * `BENT_UNIT`. A point past the edge of the part follows the nearest cell.
 *
 * This runs for every bent path on every frame, and it is most of the work of a
 * scene with jointed characters. So the curves are relative, which makes the
 * text short to write and to read, and the numbers are whole.
 */
function writePath(curves: Curves, g: Grid): string {
  const { cells, parts } = gridWeights(curves, g);
  const { corners } = g;
  const wide = 2 * (g.columns + 1);
  let out = '';
  let i = 0;
  let x = 0;
  let y = 0;
  const move = () => {
    const k = cells[i]!;
    const below = k + wide;
    const w = 4 * i++;
    const a = parts[w]!;
    const b = parts[w + 1]!;
    const c = parts[w + 2]!;
    const d = parts[w + 3]!;
    x = Math.round(
      (a * corners[k]! +
        b * corners[k + 2]! +
        c * corners[below]! +
        d * corners[below + 2]!) /
        BENT_UNIT,
    );
    y = Math.round(
      (a * corners[k + 1]! +
        b * corners[k + 3]! +
        c * corners[below + 1]! +
        d * corners[below + 3]!) /
        BENT_UNIT,
    );
  };
  for (const line of curves.parts) {
    move();
    out += `M${x} ${y}`;
    if (line.curves > 0) out += 'c';
    for (let n = 0; n < line.curves; n++) {
      const fromX = x;
      const fromY = y;
      for (let p = 0; p < 3; p++) {
        move();
        out += text(x - fromX) + text(y - fromY);
      }
    }
    if (line.closed) out += 'z';
  }
  return out;
}

/** The latest paths of some curves, for the grids that they were made with. */
const latest = new WeakMap<
  Curves,
  { corners: readonly number[]; d: string }[]
>();
/** Enough for the actors of a scene that share a character. */
const KEPT = 8;

/**
 * The path data of `writePath`. A part that didn't move keeps its text, such as
 * while the user works in the editor and nothing plays.
 */
export function bentPath(curves: Curves, g: Grid): string {
  let list = latest.get(curves);
  if (!list) latest.set(curves, (list = []));
  const { corners } = g;
  const same = list.find(
    (p) =>
      p.corners === corners ||
      (p.corners.length === corners.length &&
        p.corners.every((c, i) => c === corners[i])),
  );
  if (same) return same.d;
  const d = writePath(curves, g);
  list.unshift({ corners, d });
  if (list.length > KEPT) list.pop();
  return d;
}
