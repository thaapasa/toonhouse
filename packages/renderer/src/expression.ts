// How each expression changes a face: the shapes of the expressions, and the
// blend of them that a face shows while one expression changes into the next.
import type {
  BrowFace,
  ExpressionKind,
  ExpressionShape,
  ExpressionWeights,
  EyeFace,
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
  },
  surprised: { ...NO_CHANGE, browRaise: 1, open: 0.5, width: -0.4 },
  scared: {
    ...NO_CHANGE,
    browRaise: 0.7,
    browTilt: -0.7,
    open: 0.25,
    smile: -0.4,
    width: -0.1,
  },
  sleepy: { ...NO_CHANGE, lidDroop: 0.6, browRaise: -0.2, lidTilt: -0.2 },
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
  const { eye } = face;
  const { at, ...rest } = face.brow ?? {};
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
