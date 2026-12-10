import type { Scene, TalkSpan } from '@toonhouse/model';
import { describe, expect, it } from 'vitest';

import {
  dragTalk,
  newTalk,
  removeTalk,
  setTalkLength,
  talksOf,
  updateTalks,
} from './faceEdit.ts';

const span = (id: string, t: number, length: number): TalkSpan => ({
  id,
  t,
  length,
});

const scene = (talks?: TalkSpan[]): Scene => ({
  id: 's',
  background: 'sunny/meadow',
  actors: [
    {
      id: 'a',
      asset: { kind: 'character', id: 'sunny/blond-boy' },
      at: { x: 0, y: 0 },
      facing: 1,
      actions: [],
      ...(talks && { talks }),
    },
  ],
});

describe('talk spans', () => {
  it('adds a span of two seconds at the playhead, or less to fit', () => {
    expect(newTalk([], 'n', 1.23456)).toEqual(span('n', 1.2346, 2));
    expect(newTalk([span('b', 3, 1)], 'n', 2)).toEqual(span('n', 2, 1));
  });

  it('adds no span inside a span or where none fits', () => {
    expect(newTalk([span('b', 1, 2)], 'n', 2)).toBeNull();
    expect(newTalk([span('b', 2.05, 1)], 'n', 2)).toBeNull();
  });

  it('moves a span and its ends, and stops at the spans beside it', () => {
    const talks = [span('a', 1, 1), span('b', 4, 1), span('c', 7, 1)];
    expect(dragTalk(talks, 'b', 'block', 2.5)[1]).toEqual(span('b', 2.5, 1));
    expect(dragTalk(talks, 'b', 'block', 0)[1]).toEqual(span('b', 2, 1));
    expect(dragTalk(talks, 'b', 'end', 9)[1]).toEqual(span('b', 4, 3));
    expect(dragTalk(talks, 'b', 'start', 3)[1]).toEqual(span('b', 3, 2));
    expect(setTalkLength(talks, 'b', 0)[1]).toEqual(span('b', 4, 0.1));
  });

  it('keeps the end of a span inside the longest time', () => {
    const [moved] = dragTalk([span('a', 1, 10)], 'a', 'block', 1e9);
    expect(moved!.t + moved!.length).toBeLessThanOrEqual(86_400);
  });

  it('removes a span, and the list with the last span', () => {
    let s = updateTalks(scene(), 'a', (t) => [...t, span('x', 1, 2)]);
    expect(talksOf(s, 'a')).toEqual([span('x', 1, 2)]);
    s = updateTalks(s, 'a', (t) => removeTalk(t, 'x'));
    expect(s.actors[0]).not.toHaveProperty('talks');
  });
});
