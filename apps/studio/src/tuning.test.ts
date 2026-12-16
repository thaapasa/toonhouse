import type { CutoutRig, Rig } from '@toonhouse/model';
import { DEFAULT_EXPRESSIONS, HIP_HEIGHT } from '@toonhouse/renderer';
import { describe, expect, it } from 'vitest';

import testTree from '../../../assets/fixtures/props/test-tree/rig.json';
import boy from '../../../assets/packs/sunny/characters/blond-boy/rig.json';
import chicken from '../../../assets/packs/sunny/characters/hen/rig.json';
import wizard from '../../../assets/packs/sunny/characters/wizard/rig.json';
import { expressionFields, faceFields } from './faceTuning.ts';
import { isTuned, tuneFields, tuneValue, withTune } from './tuning.ts';

// The boy without the motion settings and the torso scale of his rig file.
const rig: CutoutRig = { ...(boy as CutoutRig) };
delete rig.motion;
rig.scales = { ...rig.scales };
delete rig.scales.torso;
delete rig.scales.handOpen;
// And without its face data, so that the face uses the defaults.
rig.face = { ...rig.face, mouth: { ...rig.face.mouth } };
delete rig.face.brow;
delete rig.face.expressions;
delete rig.face.mouth.lineWidth;
const field = (r: Rig, id: string) => tuneFields(r).find((f) => f.id === id)!;

describe('tuning', () => {
  it('lists the scales of the rig, the torso, the limbs and the motion', () => {
    const ids = tuneFields(rig).map((f) => f.id);
    expect(ids).toEqual([
      'scale.head',
      'scale.torso',
      'scale.hand',
      'scale.handOpen',
      'scale.foot',
      'limbs.legLength',
      'limbs.armLength',
      'limbs.legWidth',
      'limbs.armWidth',
      'limbs.outlineWidth',
      'motion.hipHeight',
      'motion.feetOffset',
      'motion.groundOffset',
    ]);
    expect(tuneFields(chicken as Rig).map((f) => f.id)).toEqual([
      ...Object.keys(chicken.scales).map((k) => `scale.${k}`),
      'legs.thighWidth',
      'legs.shankWidth',
      'rig.outlineWidth',
    ]);
    expect(tuneFields(testTree as Rig)).toEqual([]);
  });

  it('scales the leg length with the hip height', () => {
    const hip = field(rig, 'motion.hipHeight');
    const leg = rig.limbs.legLength;
    const lower = withTune(rig, hip, HIP_HEIGHT / 2) as CutoutRig;
    expect(lower.limbs.legLength).toBeCloseTo(leg / 2, 2);
    // Back to the default height gives back the leg length.
    const back = withTune(lower, hip, undefined) as CutoutRig;
    // Within the rounding to two decimals.
    expect(Math.abs(back.limbs.legLength - leg)).toBeLessThanOrEqual(0.011);
    expect(back.motion).toBeUndefined();
    // Other fields leave the legs alone.
    const feet = withTune(rig, field(rig, 'motion.feetOffset'), 10);
    expect((feet as CutoutRig).limbs.legLength).toBe(leg);
  });

  it('keeps the order when the rig gets a value', () => {
    const ids = tuneFields(rig).map((f) => f.id);
    const open = withTune(rig, field(rig, 'scale.handOpen'), 0.4);
    const torso = withTune(open, field(rig, 'scale.torso'), 0.9);
    expect(tuneFields(torso).map((f) => f.id)).toEqual(ids);
  });

  it('reads the fallback when the rig has no value', () => {
    expect(tuneValue(rig, field(rig, 'motion.hipHeight'))).toBe(HIP_HEIGHT);
    expect(tuneValue(rig, field(rig, 'scale.torso'))).toBe(1);
    expect(tuneValue(rig, field(rig, 'scale.handOpen'))).toBe(rig.scales.hand);
    expect(isTuned(rig, field(rig, 'motion.hipHeight'))).toBe(false);
    expect(tuneValue(rig, field(rig, 'limbs.legLength'))).toBe(
      rig.limbs.legLength,
    );
  });

  it('sets and removes a value', () => {
    const f = field(rig, 'motion.feetOffset');
    const tuned = withTune(rig, f, -10) as CutoutRig;
    expect(tuned.motion).toEqual({ feetOffset: -10 });
    expect(isTuned(tuned, f)).toBe(true);
    expect(withTune(tuned, f, undefined)).toEqual(rig);

    const head = field(rig, 'scale.head');
    expect((withTune(rig, head, 0.5) as CutoutRig).scales.head).toBe(0.5);
    const leg = field(rig, 'limbs.legLength');
    expect((withTune(rig, leg, 180) as CutoutRig).limbs.legLength).toBe(180);
    const outline = field(chicken as Rig, 'rig.outlineWidth');
    const thick = withTune(chicken as Rig, outline, 9);
    expect(tuneValue(thick, outline)).toBe(9);
    const shank = field(chicken as Rig, 'legs.shankWidth');
    expect(tuneValue(withTune(chicken as Rig, shank, 7), shank)).toBe(7);
    // A field without a fallback stays in the rig.
    expect(withTune(rig, leg, undefined)).toBe(rig);
  });
});

describe('face tuning', () => {
  it('sets a value deep in the rig and removes the objects it empties', () => {
    const x = faceFields(rig).find((f) => f.id === 'brow.at.x')!;
    const tuned = withTune(rig, x, 250) as CutoutRig;
    expect(tuned.face.brow).toEqual({ at: { x: 250 } });
    expect(tuneValue(tuned, x)).toBe(250);
    const back = withTune(tuned, x, undefined) as CutoutRig;
    expect(back.face).toEqual(rig.face);
    expect('brow' in back.face).toBe(false);
  });

  it('uses the defaults of the renderer as the fallbacks', () => {
    const fields = expressionFields(rig, 'happy');
    const smile = fields.find((f) => f.id === 'expression.smile')!;
    expect(tuneValue(rig, smile)).toBe(DEFAULT_EXPRESSIONS.happy.smile);
    const tuned = withTune(rig, smile, 0.6) as CutoutRig;
    expect(tuned.face.expressions).toEqual({ happy: { smile: 0.6 } });
    // The brow keeps its default as the fallback when the rig sets it.
    const length = faceFields(rig).find((f) => f.id === 'brow.length')!;
    const longer = withTune(rig, length, 99);
    expect(
      faceFields(longer).find((f) => f.id === 'brow.length')!.fallback,
    ).toBe(length.fallback);
  });

  it('leaves out the smile and the width of a beak', () => {
    const ids = expressionFields(chicken as Rig, 'happy').map((f) => f.id);
    expect(ids).not.toContain('expression.smile');
    expect(ids).toContain('expression.browRaise');
    expect(faceFields(chicken as Rig).map((f) => f.id)).not.toContain(
      'mouth.smile',
    );
    expect(faceFields(testTree as Rig)).toEqual([]);
  });

  it('tunes the eye with the defaults of the renderer as fallbacks', () => {
    const looks = ['expression.eyeOpen', 'expression.lookX'];
    const drawn: CutoutRig = {
      ...rig,
      face: {
        ...rig.face,
        eyeDrawing: {
          shape: 'M240 220A14 22 0 1 0 268 220A14 22 0 1 0 240 220Z',
          pupil: 'M253 228A8 14 0 1 0 269 228A8 14 0 1 0 253 228Z',
          pupilAt: { x: 261, y: 228 },
          lines: [],
          grow: { y: 0.2 },
        },
      },
    };
    const eye = faceFields(drawn).filter((f) => f.group === 'eye');
    expect(eye.map((f) => f.id)).toEqual([
      'eye.grow.x',
      'eye.grow.y',
      'eye.pupilGrow',
      'eye.reach.x',
      'eye.reach.y',
      'eye.pupilAt.x',
      'eye.pupilAt.y',
    ]);
    for (const f of eye) {
      expect(Number.isFinite(tuneValue(drawn, f)), f.id).toBe(true);
    }
    // The fallback is the default, apart from what the rig sets.
    const growY = eye.find((f) => f.id === 'eye.grow.y')!;
    expect(growY.fallback).toBe(0.3);
    expect(tuneValue(drawn, growY)).toBe(0.2);
    expect(
      tuneValue(
        drawn,
        eye.find((f) => f.id === 'eye.pupilAt.x')!,
      ),
    ).toBe(261);
    const drawnKeys = expressionFields(drawn, 'scared').map((f) => f.id);
    for (const id of looks) expect(drawnKeys).toContain(id);
  });

  it('tunes the corners and the line width of the mouth', () => {
    const fields = faceFields(rig).filter((f) => f.group === 'mouth');
    const width = fields.find((f) => f.id === 'mouth.lineWidth.back')!;
    expect(tuneValue(rig, width)).toBe(5);
    const thin = withTune(rig, width, 2) as CutoutRig;
    expect(thin.face.mouth.lineWidth).toEqual({ back: 2 });
    const back = fields.find((f) => f.id === 'mouth.back.x')!;
    expect(tuneValue(rig, back)).toBe(rig.face.mouth.back.x);
    expect(faceFields(chicken as Rig).some((f) => f.group === 'mouth')).toBe(
      false,
    );
  });

  it('has no brow fields for a head with brows of its own', () => {
    const own = wizard as Rig;
    expect(faceFields(own).some((f) => f.group === 'brow')).toBe(false);
    const ids = expressionFields(own, 'angry').map((f) => f.id);
    expect(ids).not.toContain('expression.browRaise');
    expect(ids).not.toContain('expression.browTilt');
    expect(ids).toContain('expression.lidDroop');
  });

  it('moves and sizes the base of the eye, and goes back to the defaults', () => {
    const base = faceFields(rig).filter((f) => f.group === 'eyeBase');
    expect(base.map((f) => [f.id, f.fallback])).toEqual([
      ['eyeBase.offset.x', 0],
      ['eyeBase.offset.y', 0],
      ['eyeBase.scale.x', 1],
      ['eyeBase.scale.y', 1],
      ['eyeBase.pupilScale', 1],
      ['eyeBase.lineScale', 1],
      ['eyeBase.pupilOffset.x', 0],
      ['eyeBase.pupilOffset.y', 0],
    ]);
    const x = base[0]!;
    const moved = withTune(rig, x, 6) as CutoutRig;
    expect(moved.face.eyeDrawing.offset).toEqual({ x: 6 });
    const back = withTune(moved, x, undefined) as CutoutRig;
    expect(back.face.eyeDrawing).toEqual(rig.face.eyeDrawing);
  });
});
