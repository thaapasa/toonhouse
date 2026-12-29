// The selection of the studio in the query of the URL, such as
// `?character=adventure%2Fcaptain`, so that a reload keeps it. The face that
// the views preview is there too, so that a reload or a screenshot shows the
// same expression.
import {
  EXPRESSION_KINDS,
  type ExpressionKind,
  MAX_EXPRESSION_STRENGTH,
} from '@toonhouse/model';

/** The face that the views show. See `FacePreview`. */
export interface FaceLocation {
  kind: ExpressionKind;
  /** From 0 to 100. */
  strength: number;
  talking: boolean;
}

export interface Location {
  /** The character or the prop that the rig views show. */
  rig: string;
  background: string | null;
  face: FaceLocation;
}

const isKind = (v: string | null): v is ExpressionKind =>
  (EXPRESSION_KINDS as readonly (string | null)[]).includes(v);

export interface Known {
  characters: readonly string[];
  props: readonly string[];
  backgrounds: readonly string[];
}

/**
 * The selection in `search`. An id that the studio doesn't have is skipped,
 * and the first character is used if there is no rig.
 */
export function readLocation(search: string, known: Known): Location {
  const q = new URLSearchParams(search);
  const pick = (key: string, ids: readonly string[]) => {
    const id = q.get(key);
    return id !== null && ids.includes(id) ? id : null;
  };
  return {
    rig:
      pick('character', known.characters) ??
      pick('prop', known.props) ??
      known.characters[0]!,
    background: pick('background', known.backgrounds),
    face: readFace(q),
  };
}

function readFace(q: URLSearchParams): FaceLocation {
  const kind = q.get('face');
  const strength = Number(q.get('strength') ?? 100);
  return {
    kind: isKind(kind) ? kind : 'neutral',
    strength: Number.isFinite(strength)
      ? Math.min(MAX_EXPRESSION_STRENGTH * 100, Math.max(0, strength))
      : 100,
    talking: q.get('talk') === '1',
  };
}

/** The query for a selection, with the leading `?`. */
export function locationSearch(loc: Location, known: Known): string {
  const q = new URLSearchParams();
  q.set(known.props.includes(loc.rig) ? 'prop' : 'character', loc.rig);
  if (loc.background !== null) q.set('background', loc.background);
  if (loc.face.kind !== 'neutral') q.set('face', loc.face.kind);
  if (loc.face.strength !== 100) q.set('strength', String(loc.face.strength));
  if (loc.face.talking) q.set('talk', '1');
  return `?${q.toString()}`;
}
