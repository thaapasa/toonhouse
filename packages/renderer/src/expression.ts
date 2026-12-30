// How each expression changes a face: the shapes of the expressions, and the
// blend of them that a face shows while one expression changes into the next.
import type {
  BrowFace,
  DrawnEye,
  ExpressionKind,
  ExpressionShape,
  ExpressionWeights,
  EyeFace,
  Matrix,
  Pt,
} from '@toonhouse/model';
import { EXPRESSION_KINDS } from '@toonhouse/model';

/** The face at rest: no change at all. */
export const NO_CHANGE: ExpressionShape = {
  browRaise: 0,
  browTilt: 0,
  lidDroop: 0,
  lidTilt: 0,
  lidRaise: 0,
  smile: 0,
  open: 0,
  width: 0,
  eyeOpen: 0,
  pupilSize: 0,
  lookX: 0,
  lookY: 0,
};

/**
 * How each expression looks on a face that doesn't set its own. A rig changes
 * the fields that don't suit its face in `EyeFace.expressions`.
 */
export const DEFAULT_EXPRESSIONS: Record<ExpressionKind, ExpressionShape> = {
  neutral: NO_CHANGE,
  happy: { ...NO_CHANGE, smile: 1, lidRaise: 0.35, browRaise: 0.3 },
  sad: {
    ...NO_CHANGE,
    lookY: 0.4,
    smile: -0.8,
    browTilt: -1,
    browRaise: 0.2,
    lidDroop: 0.3,
    lidTilt: -0.5,
  },
  angry: {
    ...NO_CHANGE,
    smile: -0.5,
    browTilt: 1,
    browRaise: -0.6,
    lidDroop: 0.25,
    lidTilt: 1,
    lidRaise: 0.2,
    eyeOpen: -0.15,
  },
  surprised: {
    ...NO_CHANGE,
    browRaise: 1,
    open: 0.5,
    width: -0.4,
    eyeOpen: 0.5,
    pupilSize: -0.3,
  },
  scared: {
    ...NO_CHANGE,
    eyeOpen: 0.4,
    pupilSize: -0.6,
    lookX: -0.2,
    browRaise: 0.7,
    browTilt: -0.7,
    open: 0.25,
    smile: -0.4,
    width: -0.1,
  },
  sleepy: {
    ...NO_CHANGE,
    lidDroop: 0.6,
    browRaise: -0.2,
    lidTilt: -0.2,
    lookY: 0.2,
  },
};

/** How an expression looks on a face, with the changes of the rig. */
export function expressionShape(
  face: EyeFace,
  kind: ExpressionKind,
): ExpressionShape {
  return { ...DEFAULT_EXPRESSIONS[kind], ...face.expressions?.[kind] };
}

/** The shape of a blend of expressions, with each shape in its weight. */
export function blendShape(
  face: EyeFace,
  weights: ExpressionWeights,
): ExpressionShape {
  const result = { ...NO_CHANGE };
  for (const kind of EXPRESSION_KINDS) {
    const w = weights[kind];
    if (!w) continue;
    const shape = expressionShape(face, kind);
    for (const key of Object.keys(result) as (keyof ExpressionShape)[]) {
      result[key] += shape[key] * w;
    }
  }
  return result;
}

/**
 * The eyebrow of a face. The fields that the rig doesn't set get defaults
 * from the size of the eye.
 */
export function browOf(face: EyeFace): BrowFace {
  const eye = eyeBoxOf(face);
  const { at, ...rest } = face.brow || {};
  return {
    length: eye.rx * 2.4,
    angle: 0,
    arch: eye.rx * 0.2,
    width: Math.max(4, eye.rx * 0.3),
    raise: eye.ry * 0.45,
    tilt: 18,
    ...rest,
    at: { x: eye.cx, y: eye.cy - eye.ry * 1.55, ...at },
  };
}

/** A drawn eye with the defaults for the fields that the rig doesn't set. */
export type FullDrawnEye = Required<
  Omit<
    DrawnEye,
    'grow' | 'reach' | 'offset' | 'scale' | 'pupilOffset' | 'iris' | 'glint'
  >
> &
  Pick<DrawnEye, 'iris' | 'glint'> & {
    grow: Pt;
    reach: Pt;
    offset: Pt;
    scale: Pt;
    pupilOffset: Pt;
  };

/**
 * The drawn eye of a face, with defaults for the fields that the rig doesn't
 * set. The pupil reaches a third of the eye box by default.
 */
export function drawnEyeOf(face: EyeFace): FullDrawnEye {
  const d = face.eyeDrawing;
  const { eye } = face;
  return {
    ...d,
    grow: { x: 0.1, y: 0.3, ...d.grow },
    pupilGrow: d.pupilGrow ?? 0.4,
    reach: { x: eye.rx / 3, y: eye.ry / 3, ...d.reach },
    offset: { x: 0, y: 0, ...d.offset },
    scale: { x: 1, y: 1, ...d.scale },
    pupilScale: d.pupilScale ?? 1,
    lineScale: d.lineScale ?? 1,
    pupilOffset: { x: 0, y: 0, ...d.pupilOffset },
  };
}

/**
 * Where the eye is on the face: the base move and size of the drawn eye, as a
 * transform from the pixels of the eye data to head pixels. The eye, its lids
 * and their clip all go through it, so they stay together.
 */
export function eyeBase(face: EyeFace): Matrix {
  const { offset: o, scale: s } = drawnEyeOf(face);
  const { cx, cy } = face.eye;
  return [s.x, 0, 0, s.y, cx * (1 - s.x) + o.x, cy * (1 - s.y) + o.y];
}

/** The box of the eye in head pixels, after the base move and size of the eye. */
export function eyeBoxOf(face: EyeFace): EyeFace['eye'] {
  const { offset: o, scale: s } = drawnEyeOf(face);
  const { cx, cy, rx, ry } = face.eye;
  return { cx: cx + o.x, cy: cy + o.y, rx: rx * s.x, ry: ry * s.y };
}
