import { packOf } from '@toonhouse/stage';
import { describe, expect, it } from 'vitest';

import { isTextKey } from '../i18n/index.tsx';
import { CHARACTER_CATEGORIES, PROP_CATEGORIES } from './categories.ts';
import { BACKGROUND_GROUPS, groupsToShow, RIG_GROUPS } from './groups.ts';
import { CHARACTERS, PACKS, PROPS } from './index.ts';

const idsOf = (assets: readonly { id: string }[]) =>
  assets.map((a) => a.id).sort();

describe('categories', () => {
  // An asset without a category would be missing from the lists.
  it.each([
    ['character', CHARACTERS, CHARACTER_CATEGORIES],
    ['prop', PROPS, PROP_CATEGORIES],
  ] as const)('have every %s once', (_, assets, categories) => {
    expect(Object.values(categories).flat().sort()).toEqual(idsOf(assets));
  });

  // Both languages have the same keys, which the type check makes sure of.
  it('have names, and so do the packs', () => {
    const groups = [
      ...RIG_GROUPS.character,
      ...RIG_GROUPS.prop,
      ...BACKGROUND_GROUPS,
    ];
    const keys = [
      ...groups.map((g) => `category.${g.category}`),
      ...PACKS.map((id) => `pack.${id}`),
    ];
    expect(keys.filter((key) => !isTextKey(key))).toEqual([]);
  });

  it('keep the assets of a pack next to each other', () => {
    for (const { assets } of [...RIG_GROUPS.character, ...RIG_GROUPS.prop]) {
      const packs = assets.map((a) => packOf(a.id));
      const runs = packs.filter((p, i) => p !== packs[i - 1]);
      expect(runs).toEqual([...new Set(packs)]);
    }
  });
});

describe('groupsToShow', () => {
  it('shows everything when no known pack is off', () => {
    expect(groupsToShow(RIG_GROUPS.prop, ['gone'])).toEqual(RIG_GROUPS.prop);
  });

  it('leaves out the packs that are off and the empty categories', () => {
    const groups = groupsToShow(RIG_GROUPS.character, ['sunny']);
    expect(groups.map((g) => g.category)).toEqual(['people']);
    const packs = groups[0]!.assets.map((a) => packOf(a.id));
    expect(new Set(packs)).toEqual(new Set(['adventure', 'fantasy']));
  });

  it('shows nothing when every pack is off', () => {
    expect(groupsToShow(BACKGROUND_GROUPS, PACKS)).toEqual([]);
  });
});
