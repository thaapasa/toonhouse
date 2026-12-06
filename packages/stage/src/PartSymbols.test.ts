import { describe, expect, it } from 'vitest';

import { tintContent } from './PartSymbols.tsx';

describe('tinted symbols', () => {
  it('multiplies the colors and gives the inner ids the tint', () => {
    const content =
      '<pattern id="p-pattern-robe"><path fill="#ffffff"/></pattern>' +
      '<path class="c-robe" fill="#ff8000" stroke="#ffffff80"/>' +
      '<path fill="url(#p-pattern-robe)"/><path fill="none"/>';
    expect(tintContent(content, '#808080')).toBe(
      '<pattern id="p-pattern-robe-t808080"><path fill="#808080"/></pattern>' +
        '<path class="c-robe" fill="#804000" stroke="#80808080"/>' +
        '<path fill="url(#p-pattern-robe-t808080)"/><path fill="none"/>',
    );
  });
});
