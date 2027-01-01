import type { JointedRig, PieceSetting, Rig } from '@toonhouse/model';
import { describe, expect, it } from 'vitest';

import boy from '../../../assets/packs/sunny/characters/blond-boy/rig.json';
import { pieceRig, pieceSettings, pieceVariants } from './pieces.ts';

const part = (svg: string) => ({
  svg,
  width: 10,
  height: 10,
  pivot: { x: 0, y: 0 },
});
const pieces: PieceSetting[] = [
  {
    id: 'head',
    options: [
      { id: 'wise' },
      {
        id: 'classic',
        parts: { head: part('old-head.svg'), skirt: null },
        scales: { head: 2 },
        hanging: { 'head.beard': null },
        colors: { brow: '#111111' },
        drawOrder: ['head', 'torso'],
      },
    ],
  },
  {
    id: 'robe',
    options: [
      { id: 'long' },
      {
        id: 'short',
        parts: { torso: part('short.svg') },
        scales: { head: 3 },
        cape: null,
        farShade: 0.5,
      },
    ],
  },
];
const hang = { from: { x: 0, y: 0 }, to: { x: 0, y: 9 }, hang: 1 };
const rig = {
  kind: 'jointed',
  parts: {
    head: part('head.svg'),
    torso: part('torso.svg'),
    skirt: part('skirt.svg'),
  },
  scales: { head: 1, torso: 1 },
  hanging: { 'head.beard': hang, cloak: hang },
  colors: { skin: '#ffffff' },
  cape: { part: 'cape' },
  farShade: 0.8,
  pieceSettings: pieces,
} as unknown as JointedRig;
const before = JSON.stringify(rig);

describe('pieceRig', () => {
  it('gives the rig itself for the default options and unknown choices', () => {
    for (const choice of [
      undefined,
      {},
      { head: 'wise' },
      { head: 'gone', hat: 'tall' },
    ])
      expect(pieceRig(rig, choice)).toBe(rig);
    expect(pieceRig(boy as unknown as Rig, { head: 'classic' })).toBe(boy);
  });

  it('changes some fields key by key and replaces the others', () => {
    const r = pieceRig(rig, { head: 'classic' }) as JointedRig;
    expect(r).toEqual({
      ...rig,
      parts: { head: part('old-head.svg'), torso: part('torso.svg') },
      scales: { head: 2, torso: 1 },
      hanging: { cloak: hang },
      colors: { skin: '#ffffff', brow: '#111111' },
      drawOrder: ['head', 'torso'],
    });
    expect(JSON.stringify(rig)).toBe(before);
  });

  it('applies the options of several settings in order', () => {
    const r = pieceRig(rig, { robe: 'short', head: 'classic' }) as JointedRig;
    expect(r.parts.head.svg).toBe('old-head.svg');
    expect(r.parts.torso.svg).toBe('short.svg');
    expect(r.scales.head).toBe(3);
    expect(r.farShade).toBe(0.5);
    expect(r).not.toHaveProperty('cape');
  });

  it('gives the same object for the same choice', () => {
    const r = pieceRig(rig, { head: 'classic' });
    expect(pieceRig(rig, { head: 'classic', robe: 'long' })).toBe(r);
    expect(pieceRig(rig, { head: 'classic', robe: 'short' })).not.toBe(r);
  });
});

describe('pieceVariants', () => {
  it('has the rig and each other option', () => {
    expect(pieceVariants(rig)).toEqual([
      rig,
      pieceRig(rig, { head: 'classic' }),
      pieceRig(rig, { robe: 'short' }),
    ]);
    expect(pieceSettings(boy as unknown as Rig)).toEqual([]);
  });
});
