// The backgrounds of the asset packs in assets/packs/, one folder each, with a
// background.json and the SVG files of its layers, and the drawings of the
// sky. A pack can have its own in its sky/ folder, and the other packs share
// the ones in assets/sky/.
import type { Background, SkyArt } from '@toonhouse/model';
import {
  assetFolder,
  backgroundSources,
  packOf,
  type PartSources,
  skyLibrary,
} from '@toonhouse/stage';

import { repoPath } from './characters.ts';

const files = import.meta.glob<Background>(
  '../../../assets/packs/*/backgrounds/*/background.json',
  { eager: true, import: 'default' },
);
const svgs = import.meta.glob<string>(
  [
    '../../../assets/packs/*/backgrounds/*/*.svg',
    '../../../assets/packs/*/sky/*.svg',
    '../../../assets/sky/*.svg',
  ],
  { eager: true, query: '?raw', import: 'default' },
);
const skyOf = skyLibrary(
  import.meta.glob<SkyArt>('../../../assets/packs/*/sky/sky.json', {
    eager: true,
    import: 'default',
  }),
  '../../../assets/sky/',
  svgs,
);

export interface BackgroundAsset {
  id: string;
  /** The background file, relative to the repo root. */
  file: string;
  background: Background;
  /** The SVG text of each layer, by its id. */
  sources: PartSources;
  /** The SVG text of the sun and of each cloud, by its part id. */
  skySources: PartSources;
}

function load(path: string, background: Background): BackgroundAsset {
  const { dir, id } = assetFolder(path);
  const sources = backgroundSources(background, dir, svgs);
  const sky = skyOf(packOf(id));
  return {
    id,
    file: repoPath(path),
    background: { ...background, skyArt: sky.art },
    sources,
    skySources: sky.files,
  };
}

export const BACKGROUNDS: readonly BackgroundAsset[] = Object.entries(files)
  .map(([path, bg]) => load(path, bg))
  .sort((a, b) => a.id.localeCompare(b.id));
