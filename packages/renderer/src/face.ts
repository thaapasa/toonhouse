// Blinking, talking and drawing the parts of a face: the lids, the brows and
// the mouth. Blinking and talking are functions of the time alone.
import type { CutoutFace, EyeFace, Pt } from '@toonhouse/model';

import type { DrawNode } from './draw.ts';
import { fmt } from './drawKit.ts';
import { browOf } from './expression.ts';
import {
  add,
  clamp01,
  deg,
  hash,
  lerp,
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

/** The whole mouth opening for a mouth state. */
export function mouthShape(face: CutoutFace, state: MouthState) {
  const { back, control } = lipPoints(face.mouth, state);
  const drop = 6 + state.open * face.mouth.openDepth;
  return `${upperLip(face, state)}Q${fmt(control.x - state.open * 4)} ${fmt(control.y + drop)} ${fmt(back.x)} ${fmt(back.y)}Z`;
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

/** The width of the lash line of a closed eye. */
const LASH_WIDTH = 5;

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
  const sag = 3 + closed * 5;
  return `M${fmt(cx - half)} ${fmt(y - 1 - slant)}Q${fmt(cx)} ${fmt(y + sag)} ${fmt(cx + half)} ${fmt(y - 1 + slant)}`;
}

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
      y: lower,
      width: right - left,
      height: bottom - lower,
      fill: colors.lid,
    },
  ];
  // The lash line grows in as the lid comes down, so that it doesn't pop in
  // over the eye.
  const lash =
    LASH_WIDTH * clamp01(Math.max(state.upper, Math.abs(state.tilt)) * 8);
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
 * The eyebrow for an expression, as a curved stroke. `browRaise` moves it up
 * and `browTilt` turns its front end down.
 */
export function brow(
  face: EyeFace,
  shape: { browRaise: number; browTilt: number },
  color: string,
): DrawNode {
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
  return {
    type: 'path',
    d: `M${fmt(start.x)} ${fmt(start.y)}Q${fmt(c.x)} ${fmt(c.y)} ${fmt(end.x)} ${fmt(end.y)}`,
    stroke: color,
    strokeWidth: b.width,
    lineCap: 'round',
  };
}
