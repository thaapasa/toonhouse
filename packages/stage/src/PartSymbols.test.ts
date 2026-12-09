import { describe, expect, it } from 'vitest';

import { tintableContent } from './PartSymbols.tsx';

const t = (c: string) =>
  `rgb(from ${c} calc(r * var(--tr, 1)) calc(g * var(--tg, 1)) calc(b * var(--tb, 1)) / alpha)`;

describe('tintable symbols', () => {
  it('moves the hex colors into the style', () => {
    const content =
      '<path class="c-robe" fill="#ff8000" stroke="#ffffff80" d="M0 0"/>' +
      '<path fill="url(#p-pattern-robe)"/><path fill="none"/>';
    expect(tintableContent(content)).toBe(
      `<path class="c-robe" d="M0 0" style="fill:${t('#ff8000')};stroke:${t('#ffffff80')}"/>` +
        '<path fill="url(#p-pattern-robe)"/><path fill="none"/>',
    );
  });

  it('keeps the style that an element has', () => {
    expect(tintableContent('<path style="opacity:0.5;" fill="#000"/>')).toBe(
      `<path style="opacity:0.5;fill:${t('#000')}"/>`,
    );
  });
});
