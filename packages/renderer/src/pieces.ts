// The piece settings of a rig, such as the head. Each option is a list of
// changes to the rig, and `pieceRig` makes the rig that the renderer draws.
import type {
  JointedRig,
  PieceChoice,
  PieceOption,
  PieceSetting,
  Rig,
} from '@toonhouse/model';

/** The fields that an option changes key by key. It replaces the others whole. */
const MERGED: ReadonlySet<string> = new Set([
  'parts',
  'scales',
  'hanging',
  'colors',
]);

/** The piece settings of a rig. Only a jointed character can have them. */
export const pieceSettings = (rig: Rig): readonly PieceSetting[] =>
  (rig.kind === 'jointed' && rig.pieceSettings) || [];

/**
 * The index of the option that `choice` picks for a setting. It is the first
 * option if `choice` leaves the setting out or names an option that the setting
 * doesn't have.
 */
const pickedIndex = (setting: PieceSetting, choice: PieceChoice): number =>
  Math.max(
    0,
    setting.options.findIndex((o) => o.id === choice[setting.id]),
  );

/** The option that `choice` picks for a setting. */
export const pickedOption = (
  setting: PieceSetting,
  choice: PieceChoice,
): PieceOption | undefined => setting.options[pickedIndex(setting, choice)];

/** `base` with each field of `patch`, without the fields that are null there. */
function merged(base: object | undefined, patch: object): object {
  const all = Object.entries({ ...base, ...patch });
  return Object.fromEntries(all.filter(([, v]) => v !== null));
}

function withOption(rig: JointedRig, option: PieceOption): JointedRig {
  const changes: Partial<PieceOption> = { ...option };
  delete changes.id;
  const old = rig as unknown as Record<string, object | undefined>;
  const fields = Object.entries(changes).map(([field, value]) => [
    field,
    MERGED.has(field) && value ? merged(old[field], value as object) : value,
  ]);
  return merged(rig, Object.fromEntries(fields) as object) as JointedRig;
}

// The renderer keeps some of its work by the rig object, and the app keeps the
// SVG files by it, so the same choice must give the same object in each frame.
// The result depends only on the rig and the choice.
const made = new WeakMap<Rig, Map<string, Rig>>();

/**
 * The rig with the options that `choice` picks. The options of several settings
 * apply in the order of the settings. Give the rig of the library, and not one
 * that this has made.
 */
export function pieceRig(rig: Rig, choice: PieceChoice | undefined): Rig {
  const settings = pieceSettings(rig);
  if (!choice || settings.length === 0) return rig;
  const picked = settings.map((s) => pickedIndex(s, choice));
  if (picked.every((i) => i === 0)) return rig;
  let rigs = made.get(rig);
  if (!rigs) made.set(rig, (rigs = new Map()));
  const key = picked.join();
  let result = rigs.get(key);
  if (!result) {
    // The first option has only an id, so it changes nothing.
    result = settings.reduce(
      (r, s, i) => withOption(r, s.options[picked[i]!]!),
      rig as JointedRig,
    );
    rigs.set(key, result);
  }
  return result;
}

/**
 * The rig of the library, and the rig with each other option of each setting,
 * one at a time. Together they have every part of every option.
 */
export const pieceVariants = (rig: Rig): Rig[] => [
  rig,
  ...pieceSettings(rig).flatMap((s) =>
    s.options.slice(1).map((o) => pieceRig(rig, { [s.id]: o.id })),
  ),
];
