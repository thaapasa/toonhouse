// The collapsed actors of the timeline, whose lanes are hidden, and the
// collapsed categories of the asset lists. This is a state of the editor, so it is not in the cartoon or in the undo history.
import type { Scene } from '@toonhouse/model';

/** Whether an actor of the scene has a face lane, a hand lane or a bubble lane. */
export function hasLanes(scene: Scene, actorId: string): boolean {
  const actor = scene.actors.find((a) => a.id === actorId);
  if (!actor) return false;
  return Boolean(
    actor.talks?.length ||
    actor.expressions?.length ||
    actor.arms?.length ||
    scene.bubbles?.some((b) => b.actorId === actorId),
  );
}

/**
 * Collapses or opens the actors or the categories `ids`, and leaves the others as they are.
 * Returns the same set if nothing changes, so that React can skip the render.
 */
export function withCollapsed(
  collapsed: ReadonlySet<string>,
  ids: readonly string[],
  on: boolean,
): ReadonlySet<string> {
  if (ids.every((id) => collapsed.has(id) === on)) return collapsed;
  const out = new Set(collapsed);
  for (const id of ids) {
    if (on) out.add(id);
    else out.delete(id);
  }
  return out;
}
