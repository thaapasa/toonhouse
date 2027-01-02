import { clipOf, clipsFor, drawRig, partBounds } from '@toonhouse/renderer';
import { describe, expect, it } from 'vitest';

import { CHARACTERS, PROPS } from '../library/index.ts';
import { closeUpZoom, hasMotion, roundFrame, roundLength } from './closeUp.ts';

const stage = { width: 670, height: 782 };
/** A drawing that stands on the ground. */
const box = (width: number, height: number) => ({
  x: -width / 2,
  y: -height,
  width,
  height,
});

describe('closeUpZoom', () => {
  it('leaves room to grow when it opens', () => {
    const { zoom } = closeUpZoom(null, box(250, 800), stage);
    expect(800 * zoom).toBeCloseTo(537.6);
    const chest = closeUpZoom(null, box(400, 300), stage);
    expect(400 * chest.zoom).toBeCloseTo(0.8 * 510);
  });

  it('stays while the drawing fits', () => {
    const kept = closeUpZoom(null, box(250, 800), stage);
    for (const s of [0.01, 1, 1.2])
      expect(closeUpZoom(kept, box(250 * s, 800 * s), stage)).toBe(kept);
  });

  it('drops only as much as needed, and never comes back', () => {
    const open = closeUpZoom(null, box(250, 800), stage);
    const big = closeUpZoom(open, box(500, 1600), stage);
    expect(1600 * big.zoom).toBeCloseTo(672);
    expect(closeUpZoom(big, box(250, 800), stage)).toBe(big);
  });

  it('opens again when the stage changes', () => {
    const big = closeUpZoom(
      closeUpZoom(null, box(250, 800), stage),
      box(500, 1600),
      stage,
    );
    const wider = { width: 900, height: 782 };
    expect(closeUpZoom(big, box(250, 800), wider)).toEqual(
      closeUpZoom(null, box(250, 800), wider),
    );
  });

  it('keeps a rug on the floor', () => {
    const rug = { x: -400, y: -5, width: 800, height: 405 };
    const { zoom } = closeUpZoom(null, rug, stage);
    expect(400 * zoom).toBeCloseTo(0.8 * 110);
  });
});

describe('a round of a clip', () => {
  it('has a pause at the end of a clip that plays once', () => {
    const bow = clipOf('jointed', 'bow');
    expect(roundLength(bow)).toBeCloseTo(bow.duration + 0.8);
    expect(roundFrame(bow, bow.duration + 0.5)).toEqual(
      bow.frameAt(bow.duration),
    );
  });

  it('has no pause in a loop', () => {
    const walk = clipOf('jointed', 'walk');
    expect(roundLength(walk)).toBe(walk.duration);
  });
});

describe('hasMotion', () => {
  it('tells whether a prop sways', () => {
    const rig = (id: string) => PROPS.find((p) => p.id === id)!.rig;
    expect(hasMotion(rig('fantasy/chest'))).toBe(false);
    expect(PROPS.some((p) => hasMotion(p.rig))).toBe(true);
    expect(CHARACTERS.every((c) => hasMotion(c.rig))).toBe(true);
  });
});

describe('the library', () => {
  it('draws every character and prop in each of its clips, in place', () => {
    for (const { id, rig } of [...CHARACTERS, ...PROPS])
      for (const clip of clipsFor(rig.kind)) {
        const at = (t: number) =>
          partBounds(drawRig(rig, roundFrame(clip, t), { facing: 1 }).node);
        const name = `${id} ${clip.id}`;
        const [start, end] = [at(0), at(roundLength(clip))];
        expect(start, name).not.toBeNull();
        expect(Math.abs(end!.x - start!.x), name).toBeLessThan(start!.width);
      }
  });
});
