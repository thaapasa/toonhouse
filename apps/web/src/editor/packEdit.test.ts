import { emptyContent } from '@toonhouse/model';
import { expect, it } from 'vitest';

import { togglePack } from './packEdit.ts';

it('turns a pack off and on, and keeps the other packs as they are', () => {
  const start = emptyContent();
  const one = togglePack(start, 'sunny');
  const two = togglePack(one, 'fantasy');
  expect(two).toEqual({ ...start, packsOff: ['sunny', 'fantasy'] });
  expect(togglePack(two, 'sunny').packsOff).toEqual(['fantasy']);
  expect(togglePack(one, 'sunny')).toEqual(start);
});
