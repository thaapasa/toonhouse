// The converters from each old version of the cartoon format to the next. See
// "Upgrades" in ARCHITECTURE.md. Each one works on plain JSON, and the schema
// checks the result after the last one, so a converter leaves alone what it
// doesn't understand.
import { SCENE_TAIL } from './cartoon.ts';
import type { JsonObject } from './upgrade.ts';

const isObject = (v: unknown): v is JsonObject =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const objects = (v: unknown): JsonObject[] =>
  Array.isArray(v) ? v.filter(isObject) : [];

/** The shortest talk span, the same as the shortest bubble. */
const MIN_TALK = 0.1;

/**
 * Version 1 to 2: talking is no longer a clip. Each `talk` action becomes an
 * `idle` action and a talk span over the same time, until the next action of
 * the actor. A last `talk` action talks until the end of the scene: its set
 * length, or else the tail after the last action, where the old scene ended.
 * The span takes the id of the action.
 */
export function talkActionsToSpans(content: JsonObject): JsonObject {
  return {
    ...content,
    version: 2,
    scenes: Array.isArray(content['scenes'])
      ? content['scenes'].map((scene) =>
          isObject(scene) ? convertScene(scene) : scene,
        )
      : content['scenes'],
  };
}

function convertScene(scene: JsonObject): JsonObject {
  if (!Array.isArray(scene['actors'])) return scene;
  const length =
    typeof scene['length'] === 'number' ? scene['length'] : undefined;
  return {
    ...scene,
    actors: scene['actors'].map((actor) =>
      isObject(actor) ? convertActor(actor, length) : actor,
    ),
  };
}

function convertActor(
  actor: JsonObject,
  sceneLength: number | undefined,
): JsonObject {
  const actions = objects(actor['actions']);
  if (!actions.some((a) => a['clip'] === 'talk')) return actor;
  const timeOf = (a: JsonObject) => (typeof a['t'] === 'number' ? a['t'] : 0);
  // A stable sort keeps the order of actions at the same time.
  const sorted = [...actions].sort((a, b) => timeOf(a) - timeOf(b));
  const talks = [...objects(actor['talks'])];
  for (const [i, action] of sorted.entries()) {
    if (action['clip'] !== 'talk') continue;
    const t = timeOf(action);
    const next = sorted[i + 1];
    const end = next ? timeOf(next) : (sceneLength ?? t + SCENE_TAIL);
    // The rounding drops the float error of the subtraction.
    const length = Math.round(Math.max(end - t, MIN_TALK) * 1000) / 1000;
    talks.push({ id: action['id'], t, length });
  }
  return {
    ...actor,
    actions: (actor['actions'] as unknown[]).map((a) =>
      isObject(a) && a['clip'] === 'talk' ? { ...a, clip: 'idle' } : a,
    ),
    talks,
  };
}
