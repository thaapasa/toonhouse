// The categories of the characters and the props in the asset lists. The lists
// show the categories in the order that they have here.
//
// The categories are in one file, not in the files of the assets, so that it
// takes one edit to move an asset or to split or merge categories. Saved
// cartoons don't refer to the categories, so they can change freely. Each
// category has its name in the translation files, as `category.<id>`.

export const CHARACTER_CATEGORIES = {
  people: [
    'adventure/captain',
    'adventure/quartermaster',
    'fantasy/dwarf',
    'fantasy/elf',
    'fantasy/explorer',
    'fantasy/halfling',
    'fantasy/knight',
    'fantasy/mage',
    'sunny/blond-boy',
    'sunny/emo-girl',
    'sunny/grandma',
    'sunny/raincoat-girl',
    'sunny/wizard',
  ],
  animals: ['sunny/bunny', 'sunny/duck', 'sunny/hen', 'sunny/squirrel'],
} as const;

export const PROP_CATEGORIES = {
  plants: [
    'fantasy/birch',
    'fantasy/boulder',
    'fantasy/bush',
    'fantasy/crystals',
    'fantasy/fern',
    'fantasy/flowers',
    'fantasy/gnarled-tree',
    'fantasy/mushrooms',
    'fantasy/pine',
    'fantasy/tall-grass',
    'fantasy/tree-stump',
    'sunny/apple-tree',
    'sunny/flowering-bush',
    'sunny/hedge',
    'sunny/oak',
    'sunny/round-bush',
    'sunny/spruce',
  ],
  furniture: [
    'fantasy/barrel',
    'fantasy/bed',
    'fantasy/bench',
    'fantasy/bookshelf',
    'fantasy/chair',
    'fantasy/chest',
    'fantasy/crate',
    'fantasy/rug',
    'fantasy/sack',
    'fantasy/table',
    'fantasy/throne',
  ],
  food: [
    'fantasy/apple',
    'fantasy/bottle',
    'fantasy/bread',
    'fantasy/cauldron',
    'fantasy/cheese',
    'fantasy/roast-leg',
    'fantasy/tankard',
  ],
  weapons: [
    'fantasy/arrow',
    'fantasy/axe',
    'fantasy/bow',
    'fantasy/dagger',
    'fantasy/hammer',
    'fantasy/shield',
    'fantasy/spear',
    'fantasy/staff',
    'fantasy/sword',
  ],
  light: [
    'fantasy/campfire',
    'fantasy/candle',
    'fantasy/lantern',
    'fantasy/torch',
  ],
  smallItems: [
    'fantasy/book',
    'fantasy/coin-pouch',
    'fantasy/crown',
    'fantasy/horn',
    'fantasy/key',
    'fantasy/rope',
    'fantasy/scroll',
  ],
  structures: [
    'fantasy/banner',
    'fantasy/cart',
    'fantasy/fence',
    'fantasy/gravestone',
    'fantasy/signpost',
    'fantasy/tent',
    'fantasy/well',
  ],
} as const;

export type CategoryId =
  | keyof typeof CHARACTER_CATEGORIES
  | keyof typeof PROP_CATEGORIES
  | 'outdoors'
  | 'indoors';
