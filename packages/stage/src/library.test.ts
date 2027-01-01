import type { Background, Rig, SkyArt } from '@toonhouse/model';
import { SHARED_SKY } from '@toonhouse/renderer';
import { describe, expect, it } from 'vitest';

import {
  assetFolder,
  backgroundSources,
  packOf,
  resolve,
  rigSources,
  skyLibrary,
} from './library.ts';

describe('library files', () => {
  it('finds the folder and the id of an asset', () => {
    expect(assetFolder('../../assets/packs/sunny/props/oak/rig.json')).toEqual({
      dir: '../../assets/packs/sunny/props/oak/',
      id: 'sunny/oak',
    });
    expect(packOf('sunny/oak')).toBe('sunny');
  });

  it('resolves a file against a folder', () => {
    const dir = '../../assets/packs/sunny/backgrounds/farm/';
    expect(resolve(dir, 'sky.svg')).toBe(
      '../../assets/packs/sunny/backgrounds/farm/sky.svg',
    );
    expect(resolve(dir, './sky.svg')).toBe(
      '../../assets/packs/sunny/backgrounds/farm/sky.svg',
    );
    expect(resolve(dir, '../../shared/hill.svg')).toBe(
      '../../assets/packs/sunny/shared/hill.svg',
    );
  });

  it('finds the layers of a rig, also in another folder', () => {
    const rig = {
      parts: {
        head: {
          svg: 'head.svg',
          layers: [{ id: 'hair', svg: '../shared/hair.svg' }],
        },
      },
    } as unknown as Rig;
    const files = {
      'a/boy/head.svg': 1,
      'a/shared/hair.svg': 2,
    };
    expect(rigSources(rig, 'a/boy/', files)).toEqual({
      head: 1,
      'head.hair': 2,
    });
    expect(() => rigSources(rig, 'a/girl/', files)).toThrow('a/girl/head.svg');
  });

  it('throws on a missing file of an option that is not picked', () => {
    const rig = {
      kind: 'jointed',
      parts: { head: { svg: 'head.svg' } },
      pieceSettings: [
        {
          id: 'head',
          options: [
            { id: 'wise' },
            {
              id: 'classic',
              parts: {
                head: {
                  svg: 'old.svg',
                  layers: [{ id: 'hat', svg: 'hat.svg' }],
                },
                skirt: null,
              },
            },
          ],
        },
      ],
    } as unknown as Rig;
    const files = { 'a/head.svg': 1, 'a/old.svg': 2 };
    expect(() => rigSources(rig, 'a/', files)).toThrow('a/hat.svg');
    expect(rigSources(rig, 'a/', { ...files, 'a/hat.svg': 3 })).toEqual({
      head: 1,
    });
  });

  it('finds the layers of a background', () => {
    const bg = {
      layers: [{ id: 'hills', svg: 'hills.svg' }],
    } as unknown as Background;
    const files = { 'b/farm/hills.svg': 'hills' };
    expect(backgroundSources(bg, 'b/farm/', files)).toEqual({ hills: 'hills' });
  });

  it('finds the sky drawings of a pack, or the shared ones', () => {
    const art: SkyArt = {
      sun: { svg: 'sun.svg', width: 9, height: 9, pivot: { x: 4, y: 4 } },
      clouds: [{ svg: 'puff.svg', width: 9, height: 5, pivot: { x: 4, y: 5 } }],
    };
    const files = {
      ...Object.fromEntries(
        ['sun', 'cloud-1', 'cloud-2', 'cloud-3', 'cloud-4'].map((f) => [
          `a/sky/${f}.svg`,
          f,
        ]),
      ),
      'a/packs/own/sky/sun.svg': 'own sun',
      'a/packs/own/sky/puff.svg': 'own puff',
    };
    const packs = { 'a/packs/own/sky/sky.json': art };
    const skyOf = skyLibrary(packs, 'a/sky/', files);
    expect(skyOf('own')).toEqual({
      art,
      files: { 'sky-sun': 'own sun', 'sky-cloud-1': 'own puff' },
    });
    expect(skyOf('other')).toEqual({
      art: SHARED_SKY,
      files: {
        'sky-sun': 'sun',
        'sky-cloud-1': 'cloud-1',
        'sky-cloud-2': 'cloud-2',
        'sky-cloud-3': 'cloud-3',
        'sky-cloud-4': 'cloud-4',
      },
    });
    expect(() => skyLibrary(packs, 'a/', files)).toThrow('a/sun.svg');
  });
});
