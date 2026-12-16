import { type Converter, upgradeContent } from '@toonhouse/model';
import { describe, expect, it } from 'vitest';

// Each fake converter notes that it ran, so the tests see the order.
const step =
  (from: number): Converter =>
  (content) => ({
    ...content,
    version: from + 1,
    steps: [...((content['steps'] as number[] | undefined) ?? []), from],
  });

describe('upgradeContent', () => {
  it('runs the converters in order up to the latest version', () => {
    const converters = { 1: step(1), 2: step(2), 3: step(3) };
    expect(upgradeContent({ version: 1, scenes: [] }, converters, 4)).toEqual({
      version: 4,
      scenes: [],
      steps: [1, 2, 3],
    });
    expect(upgradeContent({ version: 3 }, converters, 4)).toEqual({
      version: 4,
      steps: [3],
    });
  });

  it('gives content of the latest version as it is', () => {
    const content = { version: 4, scenes: [] };
    expect(upgradeContent(content, {}, 4)).toBe(content);
  });

  it('throws on a missing converter', () => {
    expect(() => upgradeContent({ version: 1 }, { 1: step(1) }, 4)).toThrow(
      /from version 2/,
    );
  });

  it('throws on a version newer than the latest', () => {
    expect(() => upgradeContent({ version: 5 }, {}, 4)).toThrow(/newer/);
  });

  it('throws on content without a version', () => {
    expect(() => upgradeContent({ scenes: [] }, {}, 4)).toThrow(/no version/);
    expect(() => upgradeContent(null, {}, 4)).toThrow();
  });

  it('throws if a converter gives the wrong version', () => {
    const wrong: Converter = (content) => ({ ...content, version: 3 });
    expect(() => upgradeContent({ version: 1 }, { 1: wrong }, 4)).toThrow(
      /gave no version 2/,
    );
  });
});
