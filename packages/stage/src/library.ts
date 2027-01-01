// The pure parts of loading the library, which the web app and the studio
// share. Each app finds the files with its own `import.meta.glob`, and gives
// them here as a record by path. The value of a file can be its SVG text or
// what loads it.
import type { Background, Rig, SkyArt } from '@toonhouse/model';
import { pieceSettings, SHARED_SKY, skyParts } from '@toonhouse/renderer';

import { layerKey } from './Drawing.tsx';

/**
 * The folder of a file in `packs/<pack>/<kind>/<name>/`, with the slash at the
 * end, and the id of the asset, `<pack>/<name>`. The pack is part of the id so
 * that each pack can name its assets without looking at the other packs.
 */
export function assetFolder(path: string): { dir: string; id: string } {
  const dir = path.slice(0, path.lastIndexOf('/') + 1);
  const parts = dir.split('/');
  return { dir, id: `${parts.at(-4)!}/${parts.at(-2)!}` };
}

/** The asset pack of an asset id. */
export const packOf = (id: string): string => id.slice(0, id.indexOf('/'));

/** `file` relative to the folder `dir`, with `.` and `..` resolved. */
export function resolve(dir: string, file: string): string {
  const out = dir.split('/').slice(0, -1);
  for (const s of file.split('/')) {
    if (s === '..' && out.length > 0 && out.at(-1) !== '..') out.pop();
    else if (s !== '.') out.push(s);
  }
  return out.join('/');
}

function fileAt<T>(
  files: Readonly<Record<string, T>>,
  dir: string,
  file: string,
): T {
  const path = resolve(dir, file);
  const value = files[path];
  if (value === undefined) throw new Error(`Missing ${path}`);
  return value;
}

/**
 * The SVG files of the layers of the parts of a rig in the folder `dir`, by
 * `layerKey`. Throws if a file is missing, also one that only another option of
 * a piece setting uses.
 */
export function rigSources<T>(
  rig: Rig,
  dir: string,
  files: Readonly<Record<string, T>>,
): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [part, p] of Object.entries(rig.parts)) {
    out[part] = fileAt(files, dir, p.svg);
    for (const l of p.layers ?? [])
      out[layerKey(part, l.id)] = fileAt(files, dir, l.svg);
  }
  for (const { options } of pieceSettings(rig)) {
    for (const p of options.flatMap((o) => Object.values(o.parts ?? {}))) {
      for (const { svg } of p ? [p, ...(p.layers ?? [])] : [])
        fileAt(files, dir, svg);
    }
  }
  return out;
}

/**
 * The SVG files of the layers of a background in the folder `dir`, by their
 * ids. Throws if a file is missing.
 */
export function backgroundSources<T>(
  bg: Background,
  dir: string,
  files: Readonly<Record<string, T>>,
): Record<string, T> {
  const out: Record<string, T> = {};
  for (const l of bg.layers) out[l.id] = fileAt(files, dir, l.svg);
  return out;
}

/** The drawings of the sun and the clouds of an asset pack, with their files. */
export interface SkyAsset<T> {
  art: SkyArt;
  /** The SVG file of each drawing, by its part id. */
  files: Record<string, T>;
}

/**
 * Finds the sky drawings of a pack. `packSkies` has the `sky.json` of each
 * pack that has its own, by its path `packs/<pack>/sky/sky.json`. The other
 * packs share the drawings in the folder `sharedDir`. Throws if a file is
 * missing.
 */
export function skyLibrary<T>(
  packSkies: Readonly<Record<string, SkyArt>>,
  sharedDir: string,
  files: Readonly<Record<string, T>>,
): (pack: string) => SkyAsset<T> {
  const load = (art: SkyArt, dir: string): SkyAsset<T> => ({
    art,
    files: Object.fromEntries(
      Object.entries(skyParts(art)).map(([id, d]) => [
        id,
        fileAt(files, dir, d.svg),
      ]),
    ),
  });
  const shared = load(SHARED_SKY, sharedDir);
  const own = new Map(
    Object.entries(packSkies).map(([path, art]) => {
      const dir = path.slice(0, path.lastIndexOf('/') + 1);
      return [dir.split('/').at(-3)!, load(art, dir)];
    }),
  );
  return (pack) => own.get(pack) ?? shared;
}
