import { describe, expect, it } from 'vitest';

import { type FaceLocation, locationSearch, readLocation } from './location.ts';

const rest: FaceLocation = { kind: 'neutral', strength: 100, talking: false };

const known = {
  characters: ['sunny/blond-boy', 'adventure/captain'],
  props: ['sunny/oak'],
  backgrounds: ['adventure/harbor'],
};

describe('location', () => {
  it('reads a character, a prop and a background', () => {
    expect(readLocation('?character=adventure/captain', known)).toEqual({
      rig: 'adventure/captain',
      background: null,
      face: rest,
    });
    expect(
      readLocation('?prop=sunny/oak&background=adventure/harbor', known),
    ).toEqual({
      rig: 'sunny/oak',
      background: 'adventure/harbor',
      face: rest,
    });
  });

  it('skips unknown ids', () => {
    expect(readLocation('?character=nobody&background=moon', known)).toEqual({
      rig: 'sunny/blond-boy',
      background: null,
      face: rest,
    });
    expect(readLocation('', known)).toEqual({
      rig: 'sunny/blond-boy',
      background: null,
      face: rest,
    });
  });

  it('writes what it reads', () => {
    for (const loc of [
      { rig: 'adventure/captain', background: null, face: rest },
      { rig: 'sunny/oak', background: 'adventure/harbor', face: rest },
      {
        rig: 'sunny/blond-boy',
        background: null,
        face: { kind: 'angry', strength: 40, talking: true },
      } as const,
    ]) {
      expect(readLocation(locationSearch(loc, known), known)).toEqual(loc);
    }
    expect(
      locationSearch({ rig: 'sunny/oak', background: null, face: rest }, known),
    ).toBe('?prop=sunny%2Foak');
  });

  it('reads the face to preview, and skips what it does not know', () => {
    expect(readLocation('?face=sad&strength=55&talk=1', known).face).toEqual({
      kind: 'sad',
      strength: 55,
      talking: true,
    });
    expect(readLocation('?face=grumpy&strength=x', known).face).toEqual(rest);
    expect(readLocation('?strength=150', known).face.strength).toBe(150);
    expect(readLocation('?strength=400', known).face.strength).toBe(200);
  });
});
