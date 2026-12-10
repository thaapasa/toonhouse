// The converters from each old version of the cartoon format to the next. See
// "Upgrades" in ARCHITECTURE.md. Each one works on plain JSON, and the schema
// checks the result after the last one, so a converter leaves alone what it
// doesn't understand.
import { MIN_SCENE_LENGTH, SCENE_TAIL } from './cartoon.ts';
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
 * the actor. A last `talk` action talks until the scene ends, as it did in
 * version 1. The span takes the id of the action.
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
  const end = sceneEndV1(scene);
  return {
    ...scene,
    actors: scene['actors'].map((actor) =>
      isObject(actor) ? convertActor(actor, end) : actor,
    ),
  };
}

const num = (v: unknown, fallback = 0) =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

/** How long a bubble without a set length showed in version 1. */
function textLengthV1(text: unknown): number {
  const words =
    typeof text === 'string'
      ? text.trim().split(/\s+/).filter(Boolean).length
      : 0;
  return Math.max(2, Math.round((1 + words * 0.4) * 10) / 10);
}

/**
 * Where a scene of version 1 ended, as the renderer of version 1 worked it
 * out. A walk that ends after everything else made the scene longer, and
 * the converter can't tell how long a walk takes without the library. The
 * estimate is then too short, and the scene keeps its old length anyway,
 * because `sceneLength` still counts the walk.
 */
function sceneEndV1(scene: JsonObject): number {
  const actions = objects(scene['actors']).flatMap((a) =>
    objects(a['actions']),
  );
  const bubbles = objects(scene['bubbles']);
  const camera = isObject(scene['camera'])
    ? objects(scene['camera']['entries'])
    : [];
  const changes = [scene['sky'], scene['weather']].flatMap((x) =>
    isObject(x) ? objects(x['changes']) : [],
  );
  const starts = [...actions, ...bubbles, ...camera, ...changes].map((x) =>
    num(x['t']),
  );
  if (typeof scene['length'] === 'number') {
    const min = Math.max(1, Math.max(0, ...starts) + 0.1);
    return Math.max(scene['length'], min);
  }
  const latest = Math.max(
    0,
    ...actions.map((a) => num(a['t'])),
    ...bubbles.map(
      (b) => num(b['t']) + num(b['length'], textLengthV1(b['text'])),
    ),
    ...camera.map((c) => num(c['t']) + num(c['length'])),
    ...changes.map((c) => num(c['t']) + num(c['length'])),
  );
  return Math.max(MIN_SCENE_LENGTH, Math.ceil(latest + SCENE_TAIL));
}

function convertActor(actor: JsonObject, sceneEnd: number): JsonObject {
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
    const end = next ? timeOf(next) : sceneEnd;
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
