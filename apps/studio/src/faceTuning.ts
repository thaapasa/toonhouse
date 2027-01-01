// The face data that the studio tunes: the brow, a drawn eye, the mouth, and
// how each expression looks on the face. The fallbacks are what the renderer
// uses when the rig doesn't set a value.
import type { ExpressionKind, ExpressionShape, Rig } from '@toonhouse/model';
import {
  browOf,
  DEFAULT_EXPRESSIONS,
  drawnEyeOf,
  MAX_MOUTH_OPEN,
  NO_CHANGE,
} from '@toonhouse/renderer';

import type { TuneField } from './tuning.ts';

type Range = Pick<TuneField, 'min' | 'max' | 'step'>;

const UNIT: Range = { min: 0, max: 1, step: 0.05 };
const SIGNED: Range = { min: -2, max: 2, step: 0.05 };

/** The expression fields that go only one way, from 0 to 1. */
const ONE_WAY = new Set<keyof ExpressionShape>(['lidDroop', 'lidRaise']);
/** The opening of the mouth goes past fully open, such as for a scream. */
const OPEN: Range = { min: 0, max: MAX_MOUTH_OPEN, step: 0.05 };

/** The expression fields that only a brow drawn in code uses. */
const BROW = new Set<keyof ExpressionShape>(['browRaise', 'browTilt']);

/** The fields of the brow, a drawn eye and the mouth, which every expression uses. */
export function faceFields(rig: Rig): TuneField[] {
  if (rig.kind === 'prop') return [];
  // The defaults, without what the rig sets.
  const brow = browOf({ ...rig.face, brow: {} });
  const head = rig.parts.head;
  const X: Range = { min: 0, max: head.width, step: 0.5 };
  const Y: Range = { min: 0, max: head.height, step: 0.5 };
  const field = (
    group: 'brow' | 'eyeBase' | 'eye' | 'mouth',
    path: string[],
    range: Range,
    fallback?: number,
  ): TuneField => ({
    id: `${group}.${path.join('.')}`,
    path: [
      'face',
      group === 'eye' || group === 'eyeBase' ? 'eyeDrawing' : group,
      ...path,
    ],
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
          field('brow', ['length'], { min: 0, max: 400, step: 1 }, brow.length),
          field(
            'brow',
            ['angle'],
            { min: -120, max: 120, step: 1 },
            brow.angle,
          ),
          field('brow', ['arch'], { min: -60, max: 60, step: 0.5 }, brow.arch),
          field('brow', ['width'], { min: 1, max: 40, step: 0.5 }, brow.width),
          field('brow', ['bushy'], { min: 0, max: 1, step: 0.05 }, 0),
          field('brow', ['raise'], { min: 0, max: 160, step: 1 }, brow.raise),
          field('brow', ['tilt'], { min: 0, max: 120, step: 1 }, brow.tilt),
        ];
  // The defaults of the eye, without what the rig sets.
  const drawn = rig.face.eyeDrawing;
  const eye = drawnEyeOf({
    ...rig.face,
    eyeDrawing: {
      shape: drawn.shape,
      pupil: drawn.pupil,
      pupilAt: drawn.pupilAt,
      lines: drawn.lines,
    },
  });
  // Where the eye sits and how large it is, on the neutral face.
  const MOVE: Range = { min: -80, max: 80, step: 0.5 };
  const SIZE: Range = { min: 0.25, max: 4, step: 0.01 };
  fields.push(
    field('eyeBase', ['offset', 'x'], MOVE, 0),
    field('eyeBase', ['offset', 'y'], MOVE, 0),
    field('eyeBase', ['scale', 'x'], SIZE, 1),
    field('eyeBase', ['scale', 'y'], SIZE, 1),
    field('eyeBase', ['pupilScale'], { min: 0.15, max: 4, step: 0.01 }, 1),
    field('eyeBase', ['lineScale'], { min: 0.15, max: 6, step: 0.05 }, 1),
    field('eyeBase', ['pupilOffset', 'x'], { ...MOVE, min: -40, max: 40 }, 0),
    field('eyeBase', ['pupilOffset', 'y'], { ...MOVE, min: -40, max: 40 }, 0),
  );
  const GROW: Range = { min: 0, max: 1.2, step: 0.01 };
  const REACH: Range = { min: 0, max: 60, step: 0.5 };
  fields.push(
    field('eye', ['grow', 'x'], GROW, eye.grow.x),
    field('eye', ['grow', 'y'], GROW, eye.grow.y),
    field('eye', ['pupilGrow'], { min: 0, max: 2, step: 0.01 }, eye.pupilGrow),
    field('eye', ['reach', 'x'], REACH, eye.reach.x),
    field('eye', ['reach', 'y'], REACH, eye.reach.y),
    field('eye', ['pupilAt', 'x'], X),
    field('eye', ['pupilAt', 'y'], Y),
  );
  // A beak can't smile.
  if (rig.kind === 'bird') return fields;
  const { back, front } = rig.face.mouth;
  const smile = Math.abs(front.x - back.x) / 4;
  fields.push(
    field('mouth', ['smile'], { min: 0, max: 120, step: 0.5 }, smile),
  );
  if (rig.kind === 'cutout') {
    const LINE: Range = { min: 1, max: 24, step: 0.25 };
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
  fields.push(field('mouth', ['openDepth'], { min: 0, max: 200, step: 1 }));
  return fields;
}

/** The fields of one expression, with the defaults of the renderer as fallbacks. */
export function expressionFields(rig: Rig, kind: ExpressionKind): TuneField[] {
  if (rig.kind === 'prop') return [];
  const keys = (Object.keys(NO_CHANGE) as (keyof ExpressionShape)[]).filter(
    (k) =>
      (rig.kind !== 'bird' || (k !== 'smile' && k !== 'width')) &&
      (rig.face.brow !== false || !BROW.has(k)),
  );
  return keys.map((key) => ({
    id: `expression.${key}`,
    path: ['face', 'expressions', kind, key],
    group: 'expression',
    ...(key === 'open' ? OPEN : ONE_WAY.has(key) ? UNIT : SIGNED),
    fallback: DEFAULT_EXPRESSIONS[kind][key],
  }));
}

const round2 = (v: number) => Math.round(v * 100) / 100;
