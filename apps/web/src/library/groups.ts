// The assets of each asset list, grouped into categories.
import { packOf } from '@toonhouse/stage';

import {
  type CategoryId,
  CHARACTER_CATEGORIES,
  PROP_CATEGORIES,
} from './categories.ts';
import {
  type BackgroundAsset,
  BACKGROUNDS,
  CHARACTERS,
  PROPS,
  type RigAsset,
} from './index.ts';

export interface AssetGroup<T> {
  category: CategoryId;
  /** In the order of their ids, so the assets of a pack are together. */
  assets: readonly T[];
}

const groupRigs = <K extends CategoryId>(
  assets: readonly RigAsset[],
  categories: Readonly<Record<K, readonly string[]>>,
): AssetGroup<RigAsset>[] =>
  (Object.keys(categories) as K[]).map((category) => ({
    category,
    assets: assets.filter((a) => categories[category].includes(a.id)),
  }));

/** The characters and the props, by the kind of the asset. */
export const RIG_GROUPS: Readonly<
  Record<RigAsset['kind'], readonly AssetGroup<RigAsset>[]>
> = {
  character: groupRigs(CHARACTERS, CHARACTER_CATEGORIES),
  prop: groupRigs(PROPS, PROP_CATEGORIES),
};

export const BACKGROUND_GROUPS: readonly AssetGroup<BackgroundAsset>[] = [
  {
    category: 'outdoors',
    assets: BACKGROUNDS.filter((b) => !b.background.indoor),
  },
  {
    category: 'indoors',
    assets: BACKGROUNDS.filter((b) => b.background.indoor),
  },
];

/** The groups without the packs that are off, and without empty groups. */
export const groupsToShow = <T extends { id: string }>(
  groups: readonly AssetGroup<T>[],
  packsOff: readonly string[],
): AssetGroup<T>[] =>
  groups
    .map((g) => ({
      ...g,
      assets: g.assets.filter((a) => !packsOff.includes(packOf(a.id))),
    }))
    .filter((g) => g.assets.length > 0);
