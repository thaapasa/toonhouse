// The menu of everything that an actor can do: which actions it has, in which
// groups, which ones go on now, and what the dimmed ones need first.
import type { ClipId, Gesture } from '@toonhouse/model';
import {
  actorStateAt,
  type CastActor,
  type CastScene,
  clipsFor,
  hasArms,
  type Hold,
  isMoving,
} from '@toonhouse/renderer';

import type { TextKey } from '../i18n/index.tsx';
import {
  armsOf,
  type HandAction,
  heldBy,
  newHandAction,
  type Place,
  propsToPick,
  takers,
} from './armEdit.ts';
import { newTalk, talksOf } from './faceEdit.ts';

export type MenuAction =
  | { type: 'clip'; clip: ClipId }
  | { type: 'wave' }
  | { type: 'gesture'; gesture: Gesture }
  | { type: 'point' | 'pickUp' | 'talk' | 'expression' | 'look' }
  /** Without a prop in the hand, there is no `hold`. */
  | { type: 'give' | 'putDown'; hold?: Hold };

export interface MenuItem {
  action: MenuAction;
  /** Whether it goes on at the current time. */
  on: boolean;
  /** What a dimmed action needs, or why it can't start now. */
  needs?: TextKey | undefined;
}

export interface MenuGroup {
  id: 'moving' | 'body' | 'hands' | 'face';
  items: MenuItem[];
}

const GESTURES: readonly Gesture[] = ['raise', 'hip', 'think'];

/** A name for an item that no other item of the menu has. */
export const itemKey = ({ action }: MenuItem) =>
  action.type === 'clip'
    ? action.clip
    : action.type === 'gesture'
      ? action.gesture
      : 'hold' in action
        ? `${action.type} ${action.hold?.action.id}`
        : action.type;

/** What the body of an actor does at `t`. */
export function currentClip(actor: CastActor, place: Place, t: number): ClipId {
  const kind = place.rigOf(actor)?.kind;
  return kind ? actorStateAt(actor, kind, place.bg, t).clip : 'idle';
}

/** The groups of the menu of an actor at `t`, without the empty ones. */
export function actionGroups(
  scene: CastScene,
  place: Place,
  holds: readonly Hold[],
  actor: CastActor,
  t: number,
): MenuGroup[] {
  const kind = place.rigOf(actor)?.kind;
  if (!kind) return [];
  const { id } = actor;
  const state = actorStateAt(actor, kind, place.bg, t);
  const arms = hasArms({ kind });
  const clips = clipsFor(kind)
    // These characters wave with an arm action, also during another clip.
    .filter((c) => !(arms && c.id === 'wave'))
    .map((c) => ({
      moves: isMoving(kind, c.id) || c.id === 'jump',
      item: {
        action: { type: 'clip', clip: c.id },
        on: c.id === state.clip,
      } satisfies MenuItem,
    }));

  const hands = (): MenuItem[] => {
    const held = heldBy(holds, id, t);
    const canGive = takers(scene, place, id).length > 0;
    const own = armsOf(scene, id);
    const now = own.filter((a) => a.t <= t && t < a.t + (a.length ?? Infinity));
    const needs = (what: HandAction) => {
      const made = newHandAction(own, holds, id, '', t, what);
      return 'needs' in made ? made.needs : undefined;
    };
    const each = held.length > 0 ? held : [undefined];
    return [
      {
        action: { type: 'wave' },
        on: now.some((a) => a.type === 'wave'),
        needs: needs({ type: 'wave' }),
      },
      {
        action: { type: 'point' },
        on: now.some((a) => a.type === 'point'),
        // It needs the same for any target.
        needs: needs({ type: 'point', target: { at: { x: 0, y: 0 } } }),
      },
      ...GESTURES.map((gesture) => ({
        action: { type: 'gesture' as const, gesture },
        on: now.some((a) => a.type === 'gesture' && a.gesture === gesture),
        needs: needs({ type: 'gesture', gesture }),
      })),
      {
        action: { type: 'pickUp' },
        on: false,
        needs:
          propsToPick(scene, place, holds, id, t).length > 0
            ? undefined
            : held.length > 0
              ? 'hands.noOtherProps'
              : 'hands.noProps',
      },
      ...each.map((hold): MenuItem => ({
        action: { type: 'give', ...(hold && { hold }) },
        on: false,
        needs: !hold
          ? 'hands.needsProp'
          : canGive
            ? undefined
            : 'hands.needsTaker',
      })),
      ...each.map((hold): MenuItem => ({
        action: { type: 'putDown', ...(hold && { hold }) },
        on: false,
        needs: hold ? undefined : 'hands.needsProp',
      })),
    ];
  };
  const face = (): MenuItem[] => {
    const talks = talksOf(scene, id);
    return [
      {
        action: { type: 'talk' },
        on: talks.some((s) => s.t <= t && t < s.t + s.length),
        needs: newTalk(talks, '', t) ? undefined : 'face.talksHere',
      },
      { action: { type: 'expression' }, on: false },
      ...(kind === 'jointed'
        ? [
            {
              action: { type: 'look' as const },
              on: state.action?.look === 'camera',
            },
          ]
        : []),
    ];
  };

  const groups: MenuGroup[] = [
    { id: 'moving', items: clips.filter((c) => c.moves).map((c) => c.item) },
    { id: 'body', items: clips.filter((c) => !c.moves).map((c) => c.item) },
    { id: 'hands', items: arms ? hands() : [] },
    { id: 'face', items: kind === 'prop' ? [] : face() },
  ];
  return groups.filter((g) => g.items.length > 0);
}
