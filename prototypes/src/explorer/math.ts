import { add, lerp, type Pt, rotate } from '../2d/math.ts';

export { add, clamp01, deg, lerp, type Pt, rotate, sub } from '../2d/math.ts';

/** 0 before `a`, 1 after `b`, and an even S-curve between them. */
export const ramp = (a: number, b: number, v: number) => {
  const u = Math.min(Math.max((v - a) / (b - a), 0), 1);
  return u * u * (3 - 2 * u);
};

/** Rises from 0 to 1 over `[a, b]` and falls back over `[c, d]`. */
export const pulse = (a: number, b: number, c: number, d: number, v: number) =>
  ramp(a, b, v) * (1 - ramp(c, d, v));

/** The direction of a limb that hangs down, turned by `a`. */
const down = (a: number): Pt => rotate({ x: 0, y: 1 }, a);

/** A joint of a bend: the angle changes to `angle` around the length `at`. */
export interface Joint {
  at: number;
  angle: number;
  /** Half the length that the bend takes. */
  soft: number;
}

/**
 * A limb that hangs down from the origin and bends smoothly at its joints. A
 * point of the limb is a length `v` along it and an offset `u` across it. The
 * limb keeps its width through the bend, as a sleeve does.
 */
export class Bend {
  private readonly points: Pt[] = [];
  private readonly first: number;
  private readonly step = 2;
  private readonly start: number;
  private readonly joints: Joint[];

  constructor(start: number, joints: Joint[], from: number, to: number) {
    this.start = start;
    this.joints = joints;
    this.first = Math.floor(from / this.step);
    const last = Math.ceil(to / this.step);
    let p: Pt = { x: 0, y: 0 };
    for (let i = 0; i <= last; i++) {
      this.points[i - this.first] = p;
      p = add(p, this.along(i + 0.5, this.step));
    }
    p = { x: 0, y: 0 };
    for (let i = -1; i >= this.first; i--) {
      p = add(p, this.along(i + 0.5, -this.step));
      this.points[i - this.first] = p;
    }
  }

  private along(i: number, length: number): Pt {
    const d = down(this.angleAt(i * this.step));
    return { x: d.x * length, y: d.y * length };
  }

  angleAt(v: number) {
    let a = this.start;
    let before = this.start;
    for (const j of this.joints) {
      a += (j.angle - before) * ramp(j.at - j.soft, j.at + j.soft, v);
      before = j.angle;
    }
    return a;
  }

  at(u: number, v: number): Pt {
    const f = v / this.step - this.first;
    const i = Math.min(Math.max(Math.floor(f), 0), this.points.length - 2);
    const p = this.points[i]!;
    const q = this.points[i + 1]!;
    const across = rotate({ x: u, y: 0 }, this.angleAt(v));
    return {
      x: lerp(p.x, q.x, f - i) + across.x,
      y: lerp(p.y, q.y, f - i) + across.y,
    };
  }
}

/**
 * The angles of a leg from the hip to the ankle at `target`, relative to the
 * hip, with the knee to the front.
 */
export function legAngles(target: Pt, thigh: number, shin: number) {
  const dist = Math.min(Math.hypot(target.x, target.y), thigh + shin - 0.01);
  const base = Math.atan2(-target.x, target.y);
  const angle = (a: number, b: number, c: number) =>
    Math.acos(Math.min(Math.max((a * a + b * b - c * c) / (2 * a * b), -1), 1));
  return {
    thigh: base - angle(thigh, dist, shin),
    shin: base + angle(shin, dist, thigh),
  };
}
