// Blinking, talking and drawing the parts of a face: the lids, the brows and
// the mouth. Blinking and talking are functions of the time alone.
import type {
  CutoutFace,
  ExpressionShape,
  EyeFace,
  Matrix,
  Pt,
} from '@toonhouse/model';

import type { DrawNode } from './draw.ts';
import { fmt } from './drawKit.ts';
import {
  browOf,
  drawnEyeOf,
  eyeBase,
  type FullDrawnEye,
} from './expression.ts';
import {
  add,
  clamp,
  clamp01,
  deg,
  hash,
  lerp,
  multiply,
  rotate,
  smoothstep,
  sub,
} from './math.ts';

/**
 * How closed the eye is at `t`, for blinks that start at the given times. A
 * blink shuts fast, stays shut for a frame and opens a bit slower.
 */
export function blinkAt(t: number, starts: readonly number[]) {
  let b = 0;
  for (const start of starts) {
    const close = smoothstep(start, start + 0.06, t);
    const reopen = smoothstep(start + 0.1, start + 0.2, t);
    b = Math.max(b, close * (1 - reopen));
  }
  return b;
}

/**
 * Talking: the mouth opens and closes at random, a new target about ten times
 * a second, with some frames fully closed so the words seem to break.
 */
export function talking(t: number) {
  const rate = 10;
  const k = Math.floor(t * rate);
  const u = smoothstep(0, 1, t * rate - k);
  const target = (i: number) => {
    const h = hash(i);
    return h < 0.25 ? 0 : 0.25 + 0.75 * hash(i + 1000);
  };
  return lerp(target(k), target(k + 1), u);
}

/**
 * The mouth of a cutout at a moment: how far it is open, from 0 to 1, and how
 * far it smiles and widens, from -1 to 1. See `ExpressionShape`.
 */
export interface MouthState {
  open: number;
  smile: number;
  width: number;
}

/** A closed mouth at rest, the shape that the rig sets. */
export const REST_MOUTH: MouthState = { open: 0, smile: 0, width: 0 };

/** How far the back corner of the mouth moves at `width` 1, against the width of the mouth. */
const MOUTH_WIDEN = 0.3;
/**
 * How far the control point of the lip moves down when the corner moves up,
 * against the move of the corner. The middle of the lip bends down in a
 * smile, and up in a frown.
 */
const SMILE_BEND = 0.9;

/**
 * The points of the upper lip for a mouth state. A smile moves the back
 * corner up and bends the lip down in the middle, and a frown does the
 * opposite. The width moves the back corner along the mouth.
 */
export function lipPoints(
  mouth: { back: Pt; front: Pt; control: Pt; smile?: number | undefined },
  state: MouthState,
) {
  const { back, front, control } = mouth;
  const span = front.x - back.x;
  const lift = (mouth.smile ?? Math.abs(span) / 4) * state.smile;
  const dx = -span * MOUTH_WIDEN * state.width;
  const newBack = { x: back.x + dx, y: back.y - lift };
  return {
    back: newBack,
    front,
    control: {
      x: control.x + dx / 2,
      y: control.y + lift * SMILE_BEND,
    },
    /** How far the back corner moved. */
    shift: { x: dx, y: -lift },
  };
}

/** The upper edge of the mouth: a slight smile curve. */
export function upperLip(face: CutoutFace, state: MouthState = REST_MOUTH) {
  const { back, front, control } = lipPoints(face.mouth, state);
  return `M${fmt(back.x)} ${fmt(back.y)}Q${fmt(control.x)} ${fmt(control.y)} ${fmt(front.x)} ${fmt(front.y)}`;
}

/** A mouth opens once its opening is over this, and is the lip line alone below it. */
export const MOUTH_OPENS = 0.02;

/**
 * How far an expression can open the mouth, against a mouth that is fully
 * open when talking. Past 1 it opens wider, such as for a scream.
 */
export const MAX_MOUTH_OPEN = 2;

/**
 * How much talking still opens a mouth that the expression has opened wide,
 * so that the words show also in a scream.
 */
const WIDE_TALK = 0.35;

/**
 * How open the mouth is, from the opening of the expression and of the
 * talking. The talking opens the mouth the rest of the way to fully open, and
 * at least by `WIDE_TALK` more, so a wide mouth opens even wider with the
 * words.
 */
export function mouthOpen(expression: number, talking: number) {
  const e = clamp(expression, 0, MAX_MOUTH_OPEN);
  return e + talking * Math.max(WIDE_TALK, 1 - e);
}

/**
 * How far the lower lip of an open mouth is below the upper one, at the
 * middle. The lips have a gap of `gap` apart from the opening, so that a
 * small opening still shows, and the gap grows in from where the mouth
 * opens, so that the mouth doesn't jump open in one frame.
 */
export function mouthDrop(gap: number, open: number, depth: number) {
  return gap * smoothstep(MOUTH_OPENS, 0.15, open) + open * depth;
}

/** The curve of the lower lip of an open mouth, from the front corner to the back one. */
function lowerCurve(face: CutoutFace, state: MouthState) {
  const { back, control } = lipPoints(face.mouth, state);
  const drop = mouthDrop(6, state.open, face.mouth.openDepth);
  return `Q${fmt(control.x - state.open * 4)} ${fmt(control.y + drop)} ${fmt(back.x)} ${fmt(back.y)}`;
}

/** The whole mouth opening for a mouth state. */
export function mouthShape(face: CutoutFace, state: MouthState) {
  return `${upperLip(face, state)}${lowerCurve(face, state)}Z`;
}

/** The lower lip of an open mouth as a line on its own. */
export function lowerLip(face: CutoutFace, state: MouthState) {
  const { front } = lipPoints(face.mouth, state);
  return `M${fmt(front.x)} ${fmt(front.y)}${lowerCurve(face, state)}`;
}

/** The tongue, an ellipse at the bottom of the mouth. */
export function tongue(face: CutoutFace, state: MouthState) {
  const tg = face.mouth.tongue;
  const { shift } = lipPoints(face.mouth, state);
  return {
    cx: tg.cx + shift.x / 2,
    cy: tg.cy + shift.y / 2 + state.open * tg.drop,
    rx: tg.rx * (1 + MOUTH_WIDEN * state.width),
    ry: tg.ry + state.open * tg.grow,
  };
}

/**
 * The state of the lids: how far each lid has closed over the eye, from 0
 * for open to 1 for shut, and how far the edge of the upper lid slants, from
 * -1 to 1. See `ExpressionShape`.
 */
export interface LidState {
  upper: number;
  lower: number;
  tilt: number;
}

/** The line along the lid if the face doesn't set one. */
const LASH = { width: 5, sag: 5 };

/** How far a slanted lid edge drops at the front end at `tilt` 1, against the height of the eye. */
const LID_TILT = 0.35;

/**
 * The lids for a blink and an expression. A blink closes both lids from
 * where the expression has them, and a shut eye has a level edge.
 */
export function lidState(
  blink: number,
  shape: { lidDroop: number; lidRaise: number; lidTilt: number },
): LidState {
  const open = 1 - blink;
  return {
    upper: 1 - open * (1 - clamp01(shape.lidDroop)),
    lower: 1 - open * (1 - clamp01(shape.lidRaise)),
    tilt: shape.lidTilt * open,
  };
}

/** Lid edges for a lid state: the upper lid does most of the moving. */
export function lids(face: EyeFace, state: LidState) {
  const { eye, shutY } = face;
  return {
    upper: lerp(eye.cy - eye.ry, shutY, state.upper),
    lower: lerp(eye.cy + eye.ry, shutY, state.lower),
    /** How far the front end of the upper edge is below its middle. */
    slant: state.tilt * LID_TILT * eye.ry,
  };
}

/** The lash line along the edge of the upper lid, curving down when shut. */
export function lashLine(
  face: EyeFace,
  y: number,
  slant: number,
  closed: number,
) {
  const { cx, rx } = face.eye;
  // The line stops just inside the eye ellipse.
  const half = rx - 1;
  const sag = 3 + closed * (face.lash ?? LASH).sag;
  return `M${fmt(cx - half)} ${fmt(y - 1 - slant)}Q${fmt(cx)} ${fmt(y + sag)} ${fmt(cx + half)} ${fmt(y - 1 + slant)}`;
}

/**
 * How far the lower lid reaches under the upper one, so that the white doesn't
 * show through the seam of a shut eye.
 */
const LID_OVERLAP = 0.5;

/**
 * Lids over the eye for a lid state, with the lash line along the upper lid.
 * An open eye has none.
 */
export function eyeLids(
  face: EyeFace,
  state: LidState,
  colors: { lid: string; line: string },
): DrawNode[] {
  if (state.upper <= 0.02 && state.lower <= 0.02 && Math.abs(state.tilt) < 0.02)
    return [];
  const { upper, lower, slant } = lids(face, state);
  const { eye } = face;
  const top = eye.cy - eye.ry - 2 - Math.abs(slant);
  const bottom = eye.cy + eye.ry + 2;
  // The lids reach 10 px past the eye on each side; the clip trims them. The
  // slant runs along the whole lid, so the edge at the eye is as the lash line.
  const left = eye.cx - eye.rx - 10;
  const right = eye.cx + eye.rx + 10;
  const k = slant / (eye.rx - 1);
  const edge = (x: number) => upper + (x - eye.cx) * k;
  const nodes: DrawNode[] = [
    {
      type: 'path',
      d: `M${fmt(left)} ${fmt(top)}H${fmt(right)}V${fmt(edge(right))}L${fmt(left)} ${fmt(edge(left))}Z`,
      fill: colors.lid,
    },
    {
      type: 'rect',
      x: left,
      y: lower - LID_OVERLAP,
      width: right - left,
      height: bottom - lower + LID_OVERLAP,
      fill: colors.lid,
    },
  ];
  // The lash line grows in as the lid comes down, so that it doesn't pop in
  // over the eye.
  const lash =
    (face.lash ?? LASH).width *
    clamp01(Math.max(state.upper, Math.abs(state.tilt)) * 8);
  if (lash > 0.2) {
    nodes.push({
      type: 'path',
      d: lashLine(face, upper, slant, state.upper),
      stroke: colors.line,
      strokeWidth: lash,
      lineCap: 'round',
    });
  }
  return [
    {
      type: 'group',
      clip: face.eyeClip
        ? { type: 'path', d: face.eyeClip }
        : { type: 'ellipse', ...eye },
      children: nodes,
    },
  ];
}

/**
 * The tufts of a bushy brow, from the front end of the brow to the outer one.
 * Each rises from the edge at `from` to a point at `tip`, and falls back to the
 * edge at `to`. These are shares of the length of the brow. `height` is how far
 * the point is above the edge at `bushy` 1, against the width of the brow. The
 * tufts differ, so that they look like hair and not like a saw.
 */
const TUFTS = [
  { from: 0.04, tip: 0.24, to: 0.22, height: 0.28 },
  { from: 0.22, tip: 0.47, to: 0.43, height: 0.5 },
  { from: 0.43, tip: 0.63, to: 0.6, height: 0.36 },
  { from: 0.6, tip: 0.87, to: 0.8, height: 0.62 },
  { from: 0.8, tip: 1.03, to: 0.95, height: 0.44 },
];
/** How far the last tuft reaches past the outer end at `bushy` 1, against the width of the brow. */
const END_TUFT = 0.6;
/** The width of a brow at `bushy` 1 at the front end, the middle and the outer end, against the width of its stroke. */
const BUSHY_WIDTH = { front: 1.05, middle: 1.45, outer: 0.75 };

/**
 * The outline of a bushy brow along the curve from `front` through the control
 * point `c` to `outer`. `side` is 1 if the brow runs right from its front end,
 * and -1 if it runs left.
 */
function bushyBrow(
  front: Pt,
  c: Pt,
  outer: Pt,
  side: 1 | -1,
  width: number,
  bushy: number,
) {
  const chord = sub(outer, front);
  /** The point at `u` along the curve, `h` above it. */
  const at = (u: number, h: number): Pt => {
    const tangent = unit(
      {
        x: (1 - u) * (c.x - front.x) + u * (outer.x - c.x),
        y: (1 - u) * (c.y - front.y) + u * (outer.y - c.y),
      },
      chord,
    );
    return {
      x:
        (1 - u) ** 2 * front.x +
        2 * (1 - u) * u * c.x +
        u ** 2 * outer.x +
        tangent.y * h * side,
      y:
        (1 - u) ** 2 * front.y +
        2 * (1 - u) * u * c.y +
        u ** 2 * outer.y -
        tangent.x * h * side,
    };
  };
  const w = BUSHY_WIDTH;
  /** Half of the width at `u`. */
  const half = (u: number) => {
    const full =
      u < 0.4
        ? lerp(w.front, w.middle, smoothstep(0, 0.4, u))
        : lerp(w.middle, w.outer, smoothstep(0.4, 1, u));
    return (width / 2) * lerp(1, full, bushy);
  };
  const pt = (p: Pt) => `${fmt(p.x)} ${fmt(p.y)}`;
  /** A curve to `b`, bent towards the point at `u` and `h`. */
  const bend = (u: number, h: number, b: Pt) => `Q${pt(at(u, h))} ${pt(b)}`;
  const first = TUFTS[0]!.from;
  const last = TUFTS.at(-1)!.to;
  /** The width of the brow as a share of its length. */
  const share = width / Math.max(1, Math.hypot(chord.x, chord.y));
  const past = share * (0.5 + END_TUFT * bushy);
  const d = [
    `M${pt(at(0, -half(0)))}`,
    // The blunt front end.
    `C${pt(at(-share / 2, -half(0)))} ${pt(at(-share / 2, half(0)))} ${pt(at(first, half(first)))}`,
  ];
  for (const { from, tip, to, height } of TUFTS) {
    const top = at(tip, half(tip) + height * width * bushy);
    const middle = (from + tip) / 2;
    d.push(
      bend(middle, half(middle) + height * width * bushy * 0.75, top),
      `L${pt(at(to, half(to)))}`,
    );
  }
  d.push(
    bend(1, half(1), at(1 + past, 0)),
    bend(1, -half(1), at(last, -half(last))),
  );
  // The smooth lower edge, back to the front end.
  const STEPS = 8;
  for (let i = STEPS - 1; i >= 0; i--) {
    const u = (last * i) / STEPS;
    d.push(`L${pt(at(u, -half(u)))}`);
  }
  return `${d.join('')}Z`;
}

/**
 * The eyebrow for an expression, or nothing if the head has brows of its own.
 * It is a curved stroke, or a filled shape with tufts if it is bushy.
 * `browRaise` moves it up and `browTilt` turns its right end down. That is the
 * front end, unless the face is `mirrored`, as the right eye of a face that
 * looks at the camera.
 */
export function brow(
  face: EyeFace,
  shape: { browRaise: number; browTilt: number },
  color: string,
  mirrored = false,
): DrawNode[] {
  if (face.brow === false) return [];
  const b = browOf(face);
  const angle = deg(b.angle + b.tilt * shape.browTilt);
  const mid = { x: b.at.x, y: b.at.y - b.raise * shape.browRaise };
  const half = rotate({ x: b.length / 2, y: 0 }, angle);
  const start = sub(mid, half);
  const end = add(mid, half);
  // The control point is twice as far as the arch, since the curve reaches
  // only halfway to it.
  const up = rotate({ x: 0, y: -2 * b.arch }, angle);
  const c = add(mid, up);
  const bushy = clamp01(b.bushy ?? 0);
  if (bushy > 0) {
    const d = mirrored
      ? bushyBrow(start, c, end, 1, b.width, bushy)
      : bushyBrow(end, c, start, -1, b.width, bushy);
    return [{ type: 'path', d, fill: color }];
  }
  return [
    {
      type: 'path',
      d: `M${fmt(start.x)} ${fmt(start.y)}Q${fmt(c.x)} ${fmt(c.y)} ${fmt(end.x)} ${fmt(end.y)}`,
      stroke: color,
      strokeWidth: b.width,
      lineCap: 'round',
    },
  ];
}

/** The smallest size of a drawn eye and of its pupil, against their size at rest. */
const MIN_EYE_SCALE = 0.25;
const MIN_PUPIL_SCALE = 0.15;
/**
 * How far the eye fields of an expression go each way. Past 1 they go further
 * than the rig is tuned for, such as for bulging eyes.
 */
export const EYE_LIMIT = 2;

/** How much a drawn eye grows along x and y for an expression. */
export function eyeScale(eye: FullDrawnEye, shape: { eyeOpen: number }): Pt {
  const open = clamp(shape.eyeOpen, -EYE_LIMIT, EYE_LIMIT);
  return {
    x: Math.max(MIN_EYE_SCALE, 1 + eye.grow.x * open),
    y: Math.max(MIN_EYE_SCALE, 1 + eye.grow.y * open),
  };
}

/**
 * The transform of the pupil for an expression: it grows around its middle
 * and moves by up to the reach of the eye.
 */
export function pupilTransform(
  eye: FullDrawnEye,
  shape: { pupilSize: number; lookX: number; lookY: number },
): Matrix {
  const s =
    eye.pupilScale *
    Math.max(
      MIN_PUPIL_SCALE,
      1 + eye.pupilGrow * clamp(shape.pupilSize, -EYE_LIMIT, EYE_LIMIT),
    );
  const dx =
    eye.pupilOffset.x + eye.reach.x * clamp(shape.lookX, -EYE_LIMIT, EYE_LIMIT);
  const dy =
    eye.pupilOffset.y + eye.reach.y * clamp(shape.lookY, -EYE_LIMIT, EYE_LIMIT);
  const { x, y } = eye.pupilAt;
  return [s, 0, 0, s, x * (1 - s) + dx, y * (1 - s) + dy];
}

/**
 * The eye of a face for a blink and an expression: the white, the pupil
 * clipped to the white, the lines and then the lids, all scaled around the
 * middle of the eye box. The lids shut at `shutY` in the same pixels, so a
 * blink closes the eye at any scale.
 */
export function eyeNodes(
  face: EyeFace,
  blink: number,
  shape: ExpressionShape,
  colors: {
    lid: string;
    line: string;
    eye: string;
    pupil: string;
    iris?: string;
  },
): DrawNode[] {
  const eye = drawnEyeOf(face);
  const lidNodes = eyeLids(face, lidState(blink, shape), colors);
  const scale = eyeScale(eye, shape);
  const { cx, cy } = face.eye;
  return [
    {
      type: 'group',
      transform: multiply(eyeBase(face), [
        scale.x,
        0,
        0,
        scale.y,
        cx * (1 - scale.x),
        cy * (1 - scale.y),
      ]),
      children: [
        { type: 'path', d: eye.shape, fill: colors.eye },
        {
          type: 'group',
          clip: { type: 'path', d: eye.shape },
          children: [
            {
              type: 'group',
              transform: pupilTransform(eye, shape),
              children: [
                ...(eye.iris && colors.iris
                  ? [
                      {
                        type: 'path',
                        d: eye.iris,
                        fill: colors.iris,
                      } satisfies DrawNode,
                    ]
                  : []),
                {
                  type: 'path',
                  d: eye.pupil,
                  fill: colors.pupil,
                },
                ...(eye.glint
                  ? [
                      {
                        type: 'path',
                        d: eye.glint,
                        fill: colors.eye,
                      } satisfies DrawNode,
                    ]
                  : []),
              ],
            },
          ],
        },
        ...eye.lines.map((l): DrawNode => ({
          type: 'path',
          d: l.d,
          stroke: colors.line,
          strokeWidth: l.width * eye.lineScale,
          lineCap: 'round',
          lineJoin: 'round',
        })),
        ...lidNodes,
      ],
    },
  ];
}

/** How many straight pieces a tapered curve has on each side. */
const TAPER_STEPS = 16;

/** The unit vector of `v`, or of `fallback` if `v` has no length. */
function unit(v: Pt, fallback: Pt): Pt {
  const len = Math.hypot(v.x, v.y);
  if (len > 1e-6) return { x: v.x / len, y: v.y / len };
  const f = Math.hypot(fallback.x, fallback.y);
  return f > 1e-6 ? { x: fallback.x / f, y: fallback.y / f } : { x: 1, y: 0 };
}

/**
 * A quadratic curve from `p0` through the control point `c` to `p1` as a
 * closed shape whose width goes from `w0` to `w1`, with round ends. It draws a
 * line that tapers like a traced one, which a stroke can't do.
 */
export function taperedCurve(p0: Pt, c: Pt, p1: Pt, w0: number, w1: number) {
  const chord = sub(p1, p0);
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= TAPER_STEPS; i++) {
    const u = i / TAPER_STEPS;
    const p = {
      x: (1 - u) ** 2 * p0.x + 2 * (1 - u) * u * c.x + u ** 2 * p1.x,
      y: (1 - u) ** 2 * p0.y + 2 * (1 - u) * u * c.y + u ** 2 * p1.y,
    };
    // The tangent has no length at an end that the control point sits on,
    // so the chord stands in for it.
    const tangent = unit(
      {
        x: (1 - u) * (c.x - p0.x) + u * (p1.x - c.x),
        y: (1 - u) * (c.y - p0.y) + u * (p1.y - c.y),
      },
      chord,
    );
    const h = Math.max(0, lerp(w0, w1, u)) / 2;
    left.push({ x: p.x - tangent.y * h, y: p.y + tangent.x * h });
    right.push({ x: p.x + tangent.y * h, y: p.y - tangent.x * h });
  }
  const pt = (p: Pt) => `${fmt(p.x)} ${fmt(p.y)}`;
  const arc = (r: number, to: Pt) => `A${fmt(r)} ${fmt(r)} 0 0 0 ${pt(to)}`;
  const r0 = Math.max(0, w0) / 2;
  const r1 = Math.max(0, w1) / 2;
  return [
    `M${pt(left[0]!)}`,
    ...left.slice(1).map((p) => `L${pt(p)}`),
    arc(r1, right[TAPER_STEPS]!),
    ...right
      .slice(0, -1)
      .reverse()
      .map((p) => `L${pt(p)}`),
    arc(r0, left[0]!),
    'Z',
  ].join('');
}
