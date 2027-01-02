// The choice of asset packs in the content of a cartoon.
import type { CartoonContent } from '@toonhouse/model';

/** Turns a pack off if it is on, and on if it is off. */
export function togglePack(
  content: CartoonContent,
  pack: string,
): CartoonContent {
  const { packsOff = [], ...rest } = content;
  const next = packsOff.includes(pack)
    ? packsOff.filter((p) => p !== pack)
    : [...packsOff, pack];
  return next.length > 0 ? { ...rest, packsOff: next } : rest;
}
