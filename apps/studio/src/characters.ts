// The characters and the props of the asset packs in assets/packs/, one folder
// each, with a rig.json and the SVG layers of the parts that it names.
import type { Rig } from '@toonhouse/model';
import { assetFolder, type PartSources, rigSources } from '@toonhouse/stage';

const characterRigs = import.meta.glob<Rig>(
  '../../../assets/packs/*/characters/*/rig.json',
  { eager: true, import: 'default' },
);
const propRigs = import.meta.glob<Rig>(
  '../../../assets/packs/*/props/*/rig.json',
  { eager: true, import: 'default' },
);
const svgs = import.meta.glob<string>(
  [
    '../../../assets/packs/*/characters/*/*.svg',
    '../../../assets/packs/*/props/*/*.svg',
  ],
  { eager: true, query: '?raw', import: 'default' },
);

export interface Character {
  id: string;
  /** The rig file, relative to this folder. */
  path: string;
  /** The rig file, relative to the repo root. */
  file: string;
  rig: Rig;
  parts: PartSources;
}

/** The SVG layers of `rig`, which is the rig of `c` in other pieces. */
export const partsOf = (c: Character, rig: Rig): PartSources =>
  rigSources(rig, assetFolder(c.path).dir, svgs);

/** The path of a file in assets/, relative to the repo root. */
export const repoPath = (path: string) => path.replace(/^(\.\.\/)+/, '');

function load(path: string, rig: Rig): Character {
  const { dir, id } = assetFolder(path);
  const parts = rigSources(rig, dir, svgs);
  return { id, path, file: repoPath(path), rig, parts };
}

const loadAll = (rigs: Record<string, Rig>) =>
  Object.entries(rigs)
    .map(([path, rig]) => load(path, rig))
    .sort((a, b) => a.id.localeCompare(b.id));

export const CHARACTERS: readonly Character[] = loadAll(characterRigs);
export const PROPS: readonly Character[] = loadAll(propRigs);
/** The characters and the props, which the studio edits in the same way. */
export const RIGS: readonly Character[] = [...CHARACTERS, ...PROPS];
