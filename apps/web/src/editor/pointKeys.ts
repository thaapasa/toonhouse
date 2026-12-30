// The points of a walk have no ids, so each point object gets a key, for its
// row in the properties pane and for the selection. The new object of a moved
// point gets the key of the old one, and undo brings back the old objects with
// their keys. So a key stays with its point when a point before it is added or
// removed.
import type { Pt } from '@toonhouse/model';

const keys = new WeakMap<Pt, number>();
let nextKey = 0;

export function pointKey(p: Pt): number {
  let key = keys.get(p);
  if (key === undefined) {
    key = nextKey++;
    keys.set(p, key);
  }
  return key;
}

/** Gives the key of a point to the object that takes its place. */
export const keepPointKey = (from: Pt, to: Pt) => keys.set(to, pointKey(from));

/** The index of the point with the key on a path, or -1. */
export const pointIndex = (path: readonly Pt[], key: number | null): number =>
  key === null ? -1 : path.findIndex((p) => keys.get(p) === key);
