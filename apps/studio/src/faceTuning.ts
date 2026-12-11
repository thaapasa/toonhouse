// The face data that the studio tunes: the brow, how far the mouth smiles,
// and how each expression looks on the face. The fallbacks are what the
// renderer uses when the rig doesn't set a value.
import type { ExpressionKind, ExpressionShape, Rig } from '@toonhouse/model';
import { browOf, DEFAULT_EXPRESSIONS, NO_CHANGE } from '@toonhouse/renderer';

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

/** Whether the mouth of the rig can smile and widen. */
export function mouthMoves(rig: Rig): boolean {
  if (rig.kind === 'cutout') return true;
  return (
    rig.kind === 'rabbit' &&
    (rig.parts.mouthPatch !== undefined || rig.face.eyeDrawing !== undefined)
  );
}

/** The fields of the brow and of the mouth, which every expression uses. */
export function faceFields(rig: Rig): TuneField[] {
  if (rig.kind === 'prop') return [];
  // The defaults, without what the rig sets.
  const brow = browOf({ ...rig.face, brow: {} });
  const field = (
    key: string,
    range: Range,
    fallback: number,
    sub?: string,
  ): TuneField => ({
    id: `brow.${sub ? `${key}.${sub}` : key}`,
    path: ['face', 'brow', key, ...(sub ? [sub] : [])],
    group: 'brow',
    ...range,
    fallback: round2(fallback),
  });
  const head = rig.parts.head;
  const fields = [
    field('at', { min: 0, max: head.width, step: 1 }, brow.at.x, 'x'),
    field('at', { min: 0, max: head.height, step: 1 }, brow.at.y, 'y'),
    field('length', { min: 0, max: 200, step: 1 }, brow.length),
    field('angle', { min: -60, max: 60, step: 1 }, brow.angle),
    field('arch', { min: -30, max: 30, step: 0.5 }, brow.arch),
    field('width', { min: 1, max: 20, step: 0.5 }, brow.width),
    field('raise', { min: 0, max: 80, step: 1 }, brow.raise),
    field('tilt', { min: 0, max: 60, step: 1 }, brow.tilt),
  ];
  if (rig.kind !== 'bird' && mouthMoves(rig)) {
    const { back, front } = rig.face.mouth;
    fields.push({
      id: 'mouth.smile',
      path: ['face', 'mouth', 'smile'],
      group: 'mouth',
      min: 0,
      max: 60,
      step: 0.5,
      fallback: round2(Math.abs(front.x - back.x) / 4),
    });
  }
  return fields;
}

/** The fields of one expression, with the defaults of the renderer as fallbacks. */
export function expressionFields(rig: Rig, kind: ExpressionKind): TuneField[] {
  if (rig.kind === 'prop') return [];
  const drawnEye = rig.face.eyeDrawing !== undefined;
  const keys = (Object.keys(NO_CHANGE) as (keyof ExpressionShape)[]).filter(
    (k) =>
      (mouthMoves(rig) || (k !== 'smile' && k !== 'width')) &&
      (drawnEye || !DRAWN_EYE.has(k)),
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
