// The edits that the editor couldn't save, such as after the login ended or
// when the editor closed before a save. The next editor of the cartoon starts
// from them and saves them.
import { SavedContent } from '@toonhouse/api';
import { upgradeContent } from '@toonhouse/model';

const key = (cartoonId: string) => `toonhouse-unsaved-${cartoonId}`;

/** Tells whether the browser could keep the content. */
export function keepContent(cartoonId: string, saved: SavedContent): boolean {
  try {
    localStorage.setItem(key(cartoonId), JSON.stringify(saved));
    return true;
  } catch {
    // The storage is full or turned off.
    return false;
  }
}

/**
 * The kept edits of a cartoon, upgraded to the latest format, if they are
 * there and the upgrade works.
 */
export function keptContent(cartoonId: string): SavedContent | null {
  try {
    const text = localStorage.getItem(key(cartoonId));
    if (!text) return null;
    const kept = JSON.parse(text) as { content?: unknown };
    return SavedContent.parse({
      ...kept,
      content: upgradeContent(kept.content),
    });
  } catch {
    return null;
  }
}

/** With `by`, removes the kept edits only if one of these editors kept them. */
export function clearKeptContent(cartoonId: string, by?: string[]) {
  if (by && !by.includes(keptContent(cartoonId)?.editor ?? '')) return;
  localStorage.removeItem(key(cartoonId));
}
