// Saved cartoons refer to the format and to the library by name. These tests
// fail when a change could break the cartoons that users have saved. See
// "Cartoon format versions" in ARCHITECTURE.md for what such a change needs.
import { CartoonContent } from '@toonhouse/api';
import {
  type Actor,
  type ActorAsset,
  CARTOON_VERSION,
  type ClipKind,
  upgradeContent,
} from '@toonhouse/model';
import { clipsFor, pieceSettings } from '@toonhouse/renderer';
import { describe, expect, it } from 'vitest';

import { newBubble } from '../editor/bubbles.ts';
import { newId, newScene } from '../editor/sceneEdit.ts';
import { BACKGROUNDS, CHARACTERS, PROPS } from '../library/index.ts';
import { colorIds } from './colorIds.ts';
import { pieceIds } from './pieceIds.ts';
import { v1 } from './v1.ts';
import { v2 } from './v2.ts';

const SEE = 'See "Cartoon format versions" in ARCHITECTURE.md.';

describe('cartoon format', () => {
  // The saved cartoon uses every optional field and every value of each list
  // of choices in the latest version.
  it('reads a saved cartoon of the latest version as it was saved', () => {
    const parsed = CartoonContent.safeParse(v2);
    expect(parsed.error, SEE).toBeUndefined();
    expect(parsed.data, SEE).toEqual(v2);
  });

  it('upgrades a saved cartoon of each old version to the latest', () => {
    const parsed = CartoonContent.safeParse(
      upgradeContent(structuredClone(v1)),
    );
    expect(parsed.error, SEE).toBeUndefined();
    // Version 2 turned the talk actions into talk spans.
    const boy = parsed.data!.scenes[0]!.actors[0]!;
    expect(boy.talks).toEqual(v2.scenes[0]!.actors[0]!.talks);
    expect(boy.actions).toEqual(v2.scenes[0]!.actors[0]!.actions);
  });

  // The library takes any folder as an asset, but a save accepts only the ids
  // that the schema allows, so a cartoon with a badly named asset can't be saved.
  it('accepts the id of every asset in the library', () => {
    const scene = (background: string | null, actors: Actor[] = []) => ({
      ...newScene(),
      background,
      actors,
    });
    const actor = (kind: ActorAsset['kind'], id: string): Actor => ({
      id: newId(),
      asset: { kind, id },
      at: { x: 0, y: 0 },
      facing: 1,
      actions: [],
    });
    const content = {
      version: CARTOON_VERSION,
      scenes: [
        ...BACKGROUNDS.map((b) => scene(b.id)),
        scene(null, [
          ...CHARACTERS.map((c) => actor('character', c.id)),
          ...PROPS.map((p) => actor('prop', p.id)),
        ]),
      ],
    };
    expect(CartoonContent.safeParse(content).error).toBeUndefined();
  });

  it('accepts what the editor makes for a new scene and a new bubble', () => {
    const scene = {
      ...newScene(),
      background: 'sunny/meadow',
      bubbles: [newBubble(newId(), 1, { x: 100, y: 100 }, null)],
    };
    const parsed = CartoonContent.safeParse({
      version: CARTOON_VERSION,
      scenes: [scene],
    });
    expect(parsed.error).toBeUndefined();
  });
});

/** The library ids that saved cartoons can refer to, with their rig kinds. */
const characters: Record<string, ClipKind> = {
  'sunny/blond-boy': 'cutout',
  'sunny/bunny': 'rabbit',
  'adventure/captain': 'cutout',
  'sunny/hen': 'bird',
  'sunny/duck': 'bird',
  'sunny/emo-girl': 'cutout',
  'sunny/grandma': 'cutout',
  'adventure/quartermaster': 'cutout',
  'sunny/raincoat-girl': 'cutout',
  'sunny/squirrel': 'rabbit',
  'sunny/wizard': 'cutout',
  'fantasy/explorer': 'jointed',
  'fantasy/elf': 'jointed',
  'fantasy/dwarf': 'jointed',
  'fantasy/halfling': 'jointed',
  'fantasy/knight': 'jointed',
  'fantasy/mage': 'jointed',
};
const props = [
  'fantasy/apple',
  'fantasy/arrow',
  'fantasy/axe',
  'fantasy/banner',
  'fantasy/barrel',
  'fantasy/bed',
  'fantasy/bench',
  'fantasy/birch',
  'fantasy/book',
  'fantasy/bookshelf',
  'fantasy/bottle',
  'fantasy/boulder',
  'fantasy/bow',
  'fantasy/bread',
  'fantasy/bush',
  'fantasy/campfire',
  'fantasy/candle',
  'fantasy/cart',
  'fantasy/cauldron',
  'fantasy/chair',
  'fantasy/cheese',
  'fantasy/chest',
  'fantasy/coin-pouch',
  'fantasy/crate',
  'fantasy/crown',
  'fantasy/crystals',
  'fantasy/dagger',
  'fantasy/fence',
  'fantasy/fern',
  'fantasy/flowers',
  'fantasy/gnarled-tree',
  'fantasy/gravestone',
  'fantasy/hammer',
  'fantasy/horn',
  'fantasy/key',
  'fantasy/lantern',
  'fantasy/mushrooms',
  'fantasy/pine',
  'fantasy/roast-leg',
  'fantasy/rope',
  'fantasy/rug',
  'fantasy/sack',
  'fantasy/scroll',
  'fantasy/shield',
  'fantasy/signpost',
  'fantasy/spear',
  'fantasy/staff',
  'fantasy/sword',
  'fantasy/table',
  'fantasy/tall-grass',
  'fantasy/tankard',
  'fantasy/tent',
  'fantasy/throne',
  'fantasy/torch',
  'fantasy/tree-stump',
  'fantasy/well',
  'sunny/apple-tree',
  'sunny/flowering-bush',
  'sunny/hedge',
  'sunny/oak',
  'sunny/round-bush',
  'sunny/spruce',
];
const backgrounds = [
  'sunny/farm',
  'adventure/harbor',
  'sunny/meadow',
  'sunny/village',
  'fantasy/castle',
  'fantasy/dark-forest',
  'fantasy/dwarven-hall',
  'fantasy/ruins',
  'fantasy/tavern',
  'fantasy/village',
];
const clips: Record<ClipKind, string[]> = {
  cutout: ['idle', 'walk', 'wave'],
  bird: ['idle', 'walk', 'peck', 'flap'],
  rabbit: ['idle', 'hop', 'lookout'],
  prop: ['idle', 'rustle'],
  jointed: [
    'idle',
    'walk',
    'wave',
    'bow',
    'sit',
    'crouch',
    'dance',
    'run',
    'jump',
    'cheer',
    'laugh',
    'kneel',
  ],
};

describe('library', () => {
  it('keeps every character with its rig kind', () => {
    const kinds = Object.fromEntries(
      CHARACTERS.map((c) => [c.id, c.rig.kind] as const),
    );
    expect(kinds, SEE).toMatchObject(characters);
  });

  it('keeps every prop', () => {
    expect(
      PROPS.map((p) => p.id),
      SEE,
    ).toEqual(expect.arrayContaining(props));
  });

  it('keeps every background', () => {
    expect(
      BACKGROUNDS.map((b) => b.id),
      SEE,
    ).toEqual(expect.arrayContaining(backgrounds));
  });

  it('keeps the clips of each rig kind', () => {
    for (const [kind, ids] of Object.entries(clips)) {
      const has = clipsFor(kind as ClipKind).map((c) => c.id);
      expect(has, `${kind}. ${SEE}`).toEqual(expect.arrayContaining(ids));
    }
  });

  it('keeps the color settings and the presets of each character and prop', () => {
    for (const [id, settings] of Object.entries(colorIds)) {
      const asset = [...CHARACTERS, ...PROPS].find((a) => a.id === id);
      expect(asset, `${id}. ${SEE}`).toBeDefined();
      for (const [setting, presets] of Object.entries(settings)) {
        const has = asset!.rig.colorSettings
          ?.find((c) => c.id === setting)
          ?.presets.map((p) => p.id);
        expect(has, `${id} ${setting}. ${SEE}`).toEqual(
          expect.arrayContaining(presets),
        );
      }
    }
  });

  it('keeps the piece settings and the options of each character', () => {
    for (const [id, settings] of Object.entries(pieceIds)) {
      const asset = CHARACTERS.find((a) => a.id === id);
      expect(asset, `${id}. ${SEE}`).toBeDefined();
      for (const [setting, options] of Object.entries(settings)) {
        const has = pieceSettings(asset!.rig)
          .find((s) => s.id === setting)
          ?.options.map((o) => o.id);
        expect(has, `${id} ${setting}. ${SEE}`).toEqual(
          expect.arrayContaining(options),
        );
      }
    }
  });
});
