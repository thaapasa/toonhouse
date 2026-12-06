import { describe, expect, it } from 'vitest';

import type { DrawNode } from './draw.ts';
import { IDENTITY } from './math.ts';
import { multiplyColor, partTint, shadeTint, tintNode } from './tint.ts';

describe('tints', () => {
  it('multiplies each channel and keeps the alpha', () => {
    expect(multiplyColor('#ff8000', '#808080')).toBe('#804000');
    expect(multiplyColor('#fff', '#123456')).toBe('#123456');
    expect(multiplyColor('#ffffff80', '#000000')).toBe('#00000080');
    expect(multiplyColor('none', '#000000')).toBe('none');
  });

  it('rounds part tints to levels and keeps white and black', () => {
    expect(partTint('#ffffff')).toBe('#ffffff');
    expect(partTint('#000000')).toBe('#000000');
    expect(partTint('#56659a')).toBe(partTint('#57669b'));
  });

  it('makes a gray from a shade', () => {
    expect(shadeTint(1)).toBe('#ffffff');
    expect(shadeTint(0.5)).toBe('#808080');
  });

  it('tints the colors and the parts, and a tint of a part twice', () => {
    const part: DrawNode = {
      type: 'part',
      part: 'head',
      width: 1,
      height: 1,
      transform: IDENTITY,
    };
    const node: DrawNode = {
      type: 'group',
      children: [
        part,
        { type: 'path', d: 'M0 0', stroke: '#ffffff' },
        {
          type: 'rect',
          x: 0,
          y: 0,
          width: 1,
          height: 1,
          fill: { type: 'vertical', stops: [{ at: 0, color: '#ffffff' }] },
        },
      ],
    };
    const once = tintNode(node, '#808080');
    expect(once).toEqual({
      type: 'group',
      children: [
        { ...part, tint: '#828282' },
        { type: 'path', d: 'M0 0', stroke: '#808080' },
        {
          type: 'rect',
          x: 0,
          y: 0,
          width: 1,
          height: 1,
          fill: { type: 'vertical', stops: [{ at: 0, color: '#808080' }] },
        },
      ],
    });
    const twice = tintNode(once, '#808080');
    expect(twice.type === 'group' && twice.children[0]).toEqual({
      ...part,
      tint: partTint('#414141'),
    });
    expect(tintNode(node, '#ffffff')).toBe(node);
  });
});
