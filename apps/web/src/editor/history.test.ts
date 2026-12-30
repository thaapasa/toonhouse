import { describe, expect, it } from 'vitest';

import {
  applyEdit,
  dropRun,
  type History,
  newHistory,
  redoStep,
  revertRun,
  undoStep,
} from './history.ts';

const set =
  (key: string, value: number) =>
  (c: Record<string, number>): Record<string, number> => ({
    ...c,
    [key]: value,
  });
const edit = (
  h: History<Record<string, number>>,
  key: string,
  value: number,
  run?: object,
) => applyEdit(h, set(key, value), run, 100);

describe('applyEdit', () => {
  it('makes one undo step for a run', () => {
    const run = {};
    let h = edit(newHistory({}), 'a', 1, run);
    h = edit(h, 'a', 2, run);
    h = edit(h, 'a', 3, run);
    expect(h.present).toEqual({ a: 3 });
    expect(h.past).toEqual([{}]);
  });

  it('goes on in a new step after another edit', () => {
    const run = {};
    let h = edit(newHistory({}), 'a', 1, run);
    h = edit(h, 'b', 1);
    h = edit(h, 'a', 2, run);
    expect(h.present).toEqual({ a: 2, b: 1 });
    expect(h.past).toEqual([{}, { a: 1 }, { a: 1, b: 1 }]);
  });

  it('goes on in a new step after another run', () => {
    const text = {};
    const drag = {};
    let h = edit(newHistory({}), 'a', 1, text);
    h = edit(h, 'b', 1, drag);
    h = edit(h, 'a', 2, text);
    expect(h.present).toEqual({ a: 2, b: 1 });
  });

  it('makes no step for an edit that changes nothing', () => {
    let h = edit(newHistory({}), 'a', 1);
    h = undoStep(h);
    expect(applyEdit(h, (c) => c, undefined, 100)).toBe(h);
  });

  it('goes on in a new step after an undo or a redo', () => {
    const run = {};
    let h = edit(newHistory({}), 'b', 1);
    h = edit(h, 'a', 1, run);
    h = undoStep(h);
    h = edit(h, 'a', 2, run);
    expect(h.present).toEqual({ a: 2, b: 1 });
    expect(h.past).toEqual([{}, { b: 1 }]);

    h = undoStep(h);
    h = redoStep(h);
    h = edit(h, 'a', 3, run);
    expect(h.past.at(-1)).toEqual({ a: 2, b: 1 });
  });
});

describe('dropRun', () => {
  const clean = (c: Record<string, number>) => {
    if (!('b' in c)) return c;
    const rest = { ...c };
    delete rest.b;
    return rest;
  };

  it('leaves no step when the run made the latest one', () => {
    const run = {};
    const before = edit(newHistory({}), 'a', 1);
    const h = dropRun(edit(before, 'b', 1, run), run, clean, 100);
    expect(h.present).toBe(before.present);
    expect(h.past).toEqual(before.past);
  });

  it('cleans up in a step of its own after another edit', () => {
    const run = {};
    const h = edit(edit(newHistory({}), 'b', 1, run), 'a', 1);
    const dropped = dropRun(h, run, clean, 100);
    expect(dropped.present).toEqual({ a: 1 });
    expect(dropped.past.at(-1)).toBe(h.present);
  });

  it('changes nothing without a run or anything to clean', () => {
    const h = edit(newHistory({}), 'a', 1);
    expect(dropRun(h, undefined, clean, 100)).toBe(h);
  });
});

describe('undoStep', () => {
  it('leaves no redo step for the run to drop', () => {
    const run = {};
    const first = edit(newHistory({}), 'a', 1);
    const h = edit(first, 'b', 1, run);
    expect(undoStep(h).future).toHaveLength(1);
    expect(undoStep(h, run)).toMatchObject({ present: { a: 1 }, future: [] });
  });

  it('is a normal undo when another edit came after the run', () => {
    const run = {};
    const h = edit(edit(newHistory({}), 'a', 1, run), 'b', 1);
    expect(undoStep(h, run)).toEqual(undoStep(h));
  });
});

describe('revertRun', () => {
  it('takes away the step of the run', () => {
    const run = {};
    let h = edit(newHistory({}), 'b', 1);
    h = edit(h, 'a', 1, run);
    h = edit(h, 'a', 2, run);
    h = revertRun(h, run);
    expect(h.present).toEqual({ b: 1 });
    expect(h.past).toEqual([{}]);
  });

  it('keeps an edit that came after the run', () => {
    const run = {};
    let h = edit(newHistory({}), 'a', 1, run);
    h = edit(h, 'b', 1);
    expect(revertRun(h, run)).toBe(h);
  });
});
