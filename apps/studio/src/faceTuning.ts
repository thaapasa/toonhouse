// The face data that the studio tunes: the brow, a drawn eye, the mouth, and
// how each expression looks on the face. The fallbacks are what the renderer
// uses when the rig doesn't set a value.
import type { ExpressionKind, ExpressionShape, Rig } from '@toonhouse/model';
import {
  browOf,
  DEFAULT_EXPRESSIONS,
  drawnEyeOf,
  drawnFace,
  NO_CHANGE,
} from '@toonhouse/renderer';

import type { TuneField } from './tuning.ts';

type Range = Pick<TuneField, 'min' | 'max' | 'step'>;

const UNIT: Range = { min: 0, max: 1, step: 0.05 };
const SIGNED: Range = { min: -1, max: 1, step: 0.05 };

/** The expression fields that go only one way, from 0 to 1. */
const ONE_WAY = new Set<keyof ExpressionShape>([
  'lidDroop',
  'lidRaise',
  'open',
]);

/** The expression fields that only a drawn eye uses. */
const DRAWN_EYE = new Set<keyof ExpressionShape>([
  'eyeOpen',
  'pupilSize',
  'lookX',
  'lookY',
]);

/** The expression fields that only a brow drawn in code uses. */
const BROW = new Set<keyof ExpressionShape>(['browRaise', 'browTilt']);

/** Whether the mouth of the rig can smile and widen. */
export function mouthMoves(rig: Rig): boolean {
  if (rig.kind === 'cutout') return true;
  return (
    rig.kind === 'rabbit' &&
    (rig.parts.mouthPatch !== undefined || drawnFace(rig.face))
  );
}

/** The fields of the brow, a drawn eye and the mouth, which every expression uses. */
export function faceFields(rig: Rig): TuneField[] {
  if (rig.kind === 'prop') return [];
  // The defaults, without what the rig sets.
  const brow = browOf({ ...rig.face, brow: {} });
  const head = rig.parts.head;
  const X: Range = { min: 0, max: head.width, step: 0.5 };
  const Y: Range = { min: 0, max: head.height, step: 0.5 };
  const field = (
    group: 'brow' | 'eye' | 'mouth',
    path: string[],
    range: Range,
    fallback?: number,
  ): TuneField => ({
    id: `${group}.${path.join('.')}`,
    path: ['face', group === 'eye' ? 'eyeDrawing' : group, ...path],
    group,
    ...range,
    ...(fallback === undefined ? {} : { fallback: round2(fallback) }),
  });
  // A head with brows of its own has no brow drawn in code.
  const fields: TuneField[] =
    rig.face.brow === false
      ? []
      : [
          field('brow', ['at', 'x'], { ...X, step: 1 }, brow.at.x),
          field('brow', ['at', 'y'], { ...Y, step: 1 }, brow.at.y),
          field('brow', ['length'], { min: 0, max: 200, step: 1 }, brow.length),
          field('brow', ['angle'], { min: -60, max: 60, step: 1 }, brow.angle),
          field('brow', ['arch'], { min: -30, max: 30, step: 0.5 }, brow.arch),
          field('brow', ['width'], { min: 1, max: 20, step: 0.5 }, brow.width),
          field('brow', ['raise'], { min: 0, max: 80, step: 1 }, brow.raise),
          field('brow', ['tilt'], { min: 0, max: 60, step: 1 }, brow.tilt),
        ];
  if (drawnFace(rig.face)) {
    const drawn = rig.face.eyeDrawing;
    const eye = drawnEyeOf({
      ...rig.face,
      eyeDrawing: {
        shape: drawn.shape,
        pupil: drawn.pupil,
        pupilAt: drawn.pupilAt,
        lines: drawn.lines,
      },
    })!;
    const GROW: Range = { min: 0, max: 0.6, step: 0.01 };
    const REACH: Range = { min: 0, max: 30, step: 0.5 };
    fields.push(
      field('eye', ['grow', 'x'], GROW, eye.grow.x),
      field('eye', ['grow', 'y'], GROW, eye.grow.y),
      field(
        'eye',
        ['pupilGrow'],
        { min: 0, max: 1, step: 0.01 },
        eye.pupilGrow,
      ),
      field('eye', ['reach', 'x'], REACH, eye.reach.x),
      field('eye', ['reach', 'y'], REACH, eye.reach.y),
      field('eye', ['pupilAt', 'x'], X),
      field('eye', ['pupilAt', 'y'], Y),
    );
  }
  if (rig.kind === 'bird') return fields;
  if (mouthMoves(rig)) {
    const { back, front } = rig.face.mouth;
    const smile = Math.abs(front.x - back.x) / 4;
    fields.push(
      field('mouth', ['smile'], { min: 0, max: 60, step: 0.5 }, smile),
    );
  }
  if (rig.kind === 'cutout') {
    const LINE: Range = { min: 1, max: 12, step: 0.25 };
    fields.push(
      field('mouth', ['lineWidth', 'back'], LINE, 5),
      field('mouth', ['lineWidth', 'front'], LINE, 5),
    );
  }
  for (const corner of ['back', 'front', 'control']) {
    fields.push(
      field('mouth', [corner, 'x'], X),
      field('mouth', [corner, 'y'], Y),
    );
  }
  fields.push(field('mouth', ['openDepth'], { min: 0, max: 100, step: 1 }));
  return fields;
}

/** The fields of one expression, with the defaults of the renderer as fallbacks. */
export function expressionFields(rig: Rig, kind: ExpressionKind): TuneField[] {
  if (rig.kind === 'prop') return [];
  const drawnEye = drawnFace(rig.face);
  const keys = (Object.keys(NO_CHANGE) as (keyof ExpressionShape)[]).filter(
    (k) =>
      (mouthMoves(rig) || (k !== 'smile' && k !== 'width')) &&
      (drawnEye || !DRAWN_EYE.has(k)) &&
      (rig.face.brow !== false || !BROW.has(k)),
  );
  return keys.map((key) => ({
    id: `expression.${key}`,
    path: ['face', 'expressions', kind, key],
    group: 'expression',
    ...(ONE_WAY.has(key) ? UNIT : SIGNED),
    fallback: DEFAULT_EXPRESSIONS[kind][key],
  }));
}

const round2 = (v: number) => Math.round(v * 100) / 100;
