import {
  type Bubble,
  type Expression,
  EXPRESSION_KINDS,
  type ExpressionWeights,
} from '@toonhouse/model';
import { describe, expect, it } from 'vitest';

import {
  EXPRESSION_BLEND,
  expressionAt,
  faceAt,
  talkAt,
  talkIntervals,
} from './faces.ts';

const bubble = (b: Partial<Bubble> & Pick<Bubble, 't'>): Bubble => ({
  id: `b${b.t}`,
  text: 'Hei',
  length: 2,
  at: { x: 0, y: 0 },
  width: 300,
  shape: 'speech',
  tail: true,
  fontSize: 40,
  color: '#000000',
  fill: '#ffffff',
  border: 'solid',
  borderColor: '#000000',
  borderWidth: 4,
  ...b,
});

describe('talkIntervals', () => {
  it('takes the talk spans and the attached bubbles that talk', () => {
    const actor = { id: 'a', talks: [{ id: 's', t: 10, length: 1 }] };
    const bubbles = [
      bubble({ t: 1, actorId: 'a' }),
      bubble({ t: 4, actorId: 'a', talk: false }),
      bubble({ t: 6 }),
      bubble({ t: 8, actorId: 'other' }),
    ];
    expect(talkIntervals(actor, bubbles)).toEqual([
      { start: 1, end: 3 },
      { start: 10, end: 11 },
    ]);
  });

  it('joins times that overlap or touch', () => {
    const actor = { id: 'a', talks: [{ id: 's', t: 2, length: 3 }] };
    const bubbles = [
      bubble({ t: 1, actorId: 'a' }),
      bubble({ t: 5, actorId: 'a' }),
    ];
    expect(talkIntervals(actor, bubbles)).toEqual([{ start: 1, end: 7 }]);
  });
});

describe('talkAt', () => {
  const intervals = [{ start: 1, end: 3 }];

  it('keeps the mouth closed at the ends and outside', () => {
    expect(talkAt(intervals, 0.5)).toEqual({ talking: false, open: 0 });
    expect(talkAt(intervals, 1).open).toBe(0);
    expect(talkAt(intervals, 1.01).open).toBeLessThan(0.05);
    expect(talkAt(intervals, 2.995).open).toBeLessThan(0.05);
    expect(talkAt(intervals, 3)).toEqual({ talking: false, open: 0 });
  });

  it('opens the mouth in the middle', () => {
    let most = 0;
    for (let t = 1.2; t < 2.8; t += 0.01) {
      const face = talkAt(intervals, t);
      expect(face.talking).toBe(true);
      most = Math.max(most, face.open);
    }
    expect(most).toBeGreaterThan(0.5);
  });

  it('opens the mouth in a time without an end', () => {
    const endless = [{ start: 0, end: Infinity }];
    let most = 0;
    for (let t = 0.2; t < 3; t += 0.01) {
      const { open } = talkAt(endless, t);
      expect(Number.isFinite(open)).toBe(true);
      most = Math.max(most, open);
    }
    expect(most).toBeGreaterThan(0.5);
  });

  it('keeps talking across the seam of joined times', () => {
    const joined = talkIntervals({ id: 'a' }, [
      bubble({ t: 1, actorId: 'a' }),
      bubble({ t: 3, actorId: 'a' }),
    ]);
    for (let t = 2.8; t < 3.2; t += 0.02) {
      expect(talkAt(joined, t).talking).toBe(true);
    }
  });
});

describe('faceAt', () => {
  it('gives the same face for the same time', () => {
    const actor = { id: 'a', talks: [{ id: 's', t: 0, length: 5 }] };
    expect(faceAt(actor, [], 2.34)).toEqual(faceAt(actor, [], 2.34));
  });

  it('moves the mouths of two actors apart', () => {
    const talks = [{ id: 's', t: 0, length: 5 }];
    const opens = (id: string) =>
      [1, 1.5, 2, 2.5, 3].map((t) => faceAt({ id, talks }, [], t).open);
    expect(opens('a')).not.toEqual(opens('b'));
  });
});

describe('expressionAt', () => {
  const mark = (t: number, kind: Expression['kind'], strength?: number) => ({
    id: `${kind}${t}`,
    t,
    kind,
    ...(strength !== undefined && { strength }),
  });
  const close = (a: ExpressionWeights, b: ExpressionWeights) => {
    for (const k of EXPRESSION_KINDS)
      expect(a[k] ?? 0, k).toBeCloseTo(b[k] ?? 0, 3);
  };

  it('is neutral before the first expression', () => {
    expect(expressionAt([mark(2, 'happy')], 1.9)).toEqual({ neutral: 1 });
    expect(expressionAt([], 5)).toEqual({ neutral: 1 });
  });

  it('gets to the full expression after the blend', () => {
    close(expressionAt([mark(2, 'happy')], 2 + EXPRESSION_BLEND), {
      happy: 1,
    });
    close(expressionAt([mark(2, 'sad', 0.4)], 9), { sad: 0.4, neutral: 0.6 });
  });

  it('doubles the expression at 200 %, with no neutral left', () => {
    close(expressionAt([mark(1, 'surprised', 2)], 9), { surprised: 2 });
  });

  it('shows a neutral face at strength 0', () => {
    close(expressionAt([mark(1, 'angry', 0)], 3), { neutral: 1 });
  });

  it('changes without a jump, also between marks closer than the blend', () => {
    const marks = [mark(1, 'happy'), mark(1.1, 'angry'), mark(3, 'neutral')];
    let last = expressionAt(marks, 0.9);
    for (let t = 0.9; t < 4; t += 0.005) {
      const now = expressionAt(marks, t);
      for (const k of EXPRESSION_KINDS)
        expect(Math.abs((now[k] ?? 0) - (last[k] ?? 0))).toBeLessThan(0.05);
      last = now;
    }
  });

  it('does not depend on the order of the marks', () => {
    const marks = [mark(1, 'happy'), mark(2, 'sad'), mark(1.2, 'scared')];
    for (const t of [1.1, 1.3, 2.2]) {
      expect(expressionAt(marks, t)).toEqual(
        expressionAt([...marks].reverse(), t),
      );
    }
  });

  it('gives the expression to the face of the actor', () => {
    const actor = { id: 'a', expressions: [mark(0, 'surprised')] };
    close(faceAt(actor, [], 1).expression, { surprised: 1 });
  });
});
