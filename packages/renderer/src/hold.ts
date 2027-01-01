// Who holds which prop at a time `t`, where the props are that somebody has put
// down, and what the actors point at. An arm action gives only when it starts and how long it takes,
// and the rest follows from the actions of all the actors.
import type {
  ArmAction,
  ArmLayer,
  Background,
  Hand,
  HoldAction,
  HoldPose,
  JointedRig,
  PointTarget,
  PropGrip,
  PropRig,
  Pt,
  Rig,
} from '@toonhouse/model';

import { actorScaleAt } from './background.ts';
import type { CastActor } from './cast.ts';
import { restClip } from './clips/index.ts';
import { drawRig, partBounds } from './draw.ts';
import type { ArmLayers, HeldProp } from './jointed/arms.ts';
import { shoulderHeight } from './jointed/arms.ts';
import { type Body, bodyOf } from './jointed/body.ts';
import { deg, lerp, rotate, smoothstep } from './math.ts';
import { actorStateAt } from './scene.ts';

/** How long the hand takes to get to a prop, or to the place to put it. */
export const REACH_TIME = 0.8;
/** How long the hand takes from there to how it carries the prop. */
const RAISE_TIME = 0.55;
/** How long an empty hand takes back to the motion of the body. */
const RETURN_TIME = 0.5;
/** How long a prop slides if the hand doesn't get all the way to its place. */
const SLIDE_TIME = 0.25;

/** How long an arm takes into a gesture or to point. */
export const GESTURE_IN = 0.5;
/** How long it takes back out of it. */
const GESTURE_OUT = 0.4;

/** A hold with its times worked out from the holds around it. */
export interface Hold {
  action: HoldAction;
  holder: CastActor;
  prop: CastActor;
  /** When the hand closes around the prop. */
  grab: number;
  /** When the hand starts towards the place to put the prop. */
  put: number;
  /** When the hand lets go, `Infinity` if it never does. */
  end: number;
  /** Whether another hand takes the prop at the end. */
  given: boolean;
}

/** Whether actors of the kind can hold props and wave on their own. */
export const hasArms = (rig: Pick<Rig, 'kind'> | undefined) =>
  rig?.kind === 'jointed';

/** The arm actions in the order of their times. */
export const sortedArms = (arms: readonly ArmAction[] | undefined) =>
  [...(arms ?? [])].sort((a, b) => a.t - b.t);

/** From 0 at `a` to 1 at `b`, also if both are the same time. */
const ramp = (a: number, b: number, t: number) =>
  b <= a ? (t >= b ? 1 : 0) : smoothstep(a, b, t);

/** When the hand has the prop, for a hold from `t` to `end`. */
const grabTime = (t: number, end: number) =>
  t <= 0 ? 0 : t + Math.min(REACH_TIME, (end - t) / 2);
const putTime = (grab: number, end: number) => Math.max(grab, end - REACH_TIME);

/**
 * The holds of a scene, in the order that the hands take the props. A hand
 * holds one thing at a time, so the next hold of the same hand ends a hold. A
 * prop is in one hand at a time, so the next hand that takes it ends a hold too.
 *
 * Only props can be held. Characters could hold each other in a circle, and
 * then neither would have a place.
 */
export function sceneHolds(
  actors: readonly CastActor[],
  rigOf: (actor: CastActor) => Rig | undefined,
): Hold[] {
  const holds: Hold[] = [];
  let props: Map<string, CastActor> | null = null;
  for (const holder of actors) {
    if (!holder.arms?.length || !hasArms(rigOf(holder))) continue;
    props ??= new Map(
      actors.filter((a) => rigOf(a)?.kind === 'prop').map((a) => [a.id, a]),
    );
    const own = sortedArms(holder.arms).flatMap((action) => {
      const prop = action.type === 'hold' && props!.get(action.prop);
      return prop ? [{ action, prop }] : [];
    });
    own.forEach(({ action, prop }, i) => {
      const next = own.slice(i + 1).find((n) => n.action.hand === action.hand);
      const end = Math.min(
        action.length === undefined ? Infinity : action.t + action.length,
        next?.action.t ?? Infinity,
      );
      const grab = grabTime(action.t, end);
      const put = putTime(grab, end);
      holds.push({ action, holder, prop, grab, put, end, given: false });
    });
  }
  holds.sort((a, b) => a.grab - b.grab);
  holds.forEach((h, i) => {
    const next = holds.slice(i + 1).find((n) => n.prop.id === h.prop.id);
    if (!next || next.grab > h.end) return;
    h.end = next.grab;
    h.put = putTime(h.grab, h.end);
    h.given = true;
  });
  return holds;
}

/** The hold that has the prop at `t`, or undefined if it stands somewhere. */
export const holdOf = (
  holds: readonly Hold[],
  prop: string,
  t: number,
): Hold | undefined =>
  holds.findLast((h) => h.prop.id === prop && h.grab <= t && t < h.end);

/** A place where a prop changes hands, or where it stands. */
interface Place {
  /** The grip on the ground layer, in frame pixels. */
  grip: Pt;
  /** The ground point of the prop, if it stands on the ground there. */
  at: Pt;
  facing: 1 | -1;
  /** Frame pixels for each pixel of the prop. */
  scale: number;
  /** The turn of the prop on the screen, in radians. */
  turn: number;
}

interface Holding {
  /** 1 if the prop faces the same way as the holder. */
  side: 1 | -1;
  from: Place;
  to: Place;
  carry: Carry;
}

/** How a character carries a prop, in the pixels of the character. */
interface Carry {
  pose: HoldPose;
  grip: PropGrip;
  /** The turn of the prop from how it is drawn, in radians. */
  turn: number;
  handle: number;
  below: number;
}

/** The grips of a prop. One without grips is held in the middle. */
export function gripsOf(rig: PropRig): PropGrip[] {
  if (rig.grips?.length) return rig.grips;
  const root = rig.bones[0];
  const part = root && rig.parts[root.part];
  if (!part) return [];
  const at = { x: part.width / 2, y: part.height / 2 };
  return [{ id: 'middle', at, angle: 0 }];
}

/** A grip in the pixels of the drawing of a prop that faces right. */
function gripPoint(rig: PropRig, grip: PropGrip): Pt {
  const root = rig.bones[0]!;
  const { pivot } = rig.parts[root.part]!;
  const s = root.scale ?? 1;
  return { x: (grip.at.x - pivot.x) * s, y: (grip.at.y - pivot.y) * s };
}

/** How the arm carries a prop, if the action doesn't say. */
export const holdPose = (rig: PropRig): HoldPose => rig.hold?.pose ?? 'front';

/** Where the working end of a prop points, clockwise from up. */
const DEFAULT_ANGLE: Partial<Record<HoldPose, number>> = { up: 25, staff: 0 };

/** The angle in the range from -π to π. */
const wrapped = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

function gripFor(
  rig: PropRig,
  id: string | undefined,
  pose: HoldPose,
  reach: number,
): PropGrip {
  const grips = gripsOf(rig);
  const chosen = grips.find((g) => g.id === id);
  if (chosen) return chosen;
  if (pose === 'staff') {
    // As high as the arm holds a staff well.
    const height = (g: PropGrip) => -gripPoint(rig, g).y;
    const low = grips.filter((g) => height(g) <= reach);
    if (low.length > 0) return low.sort((a, b) => height(b) - height(a))[0]!;
    return [...grips].sort((a, b) => height(a) - height(b))[0]!;
  }
  return grips[0]!;
}

/** The id of the grip that the hand of a holder takes. */
export function gripOfHold(
  action: Pick<HoldAction, 'grip' | 'pose'>,
  prop: PropRig,
  propScale: number,
  holder: JointedRig,
  holderScale: number,
): string {
  const pose = action.pose ?? holdPose(prop);
  const reach =
    (0.95 * shoulderHeight(holder, bodyOf(holder)) * holderScale) / propScale;
  return gripFor(prop, action.grip, pose, reach).id;
}

/** The leg of a character in rig pixels, and how high its shoulders are. */
export function reachOf(rig: JointedRig): { leg: number; shoulder: number } {
  const body = bodyOf(rig);
  return { leg: body.leg, shoulder: shoulderHeight(rig, body) };
}

/** The lengths of a character that places a prop, in rig pixels. */
const FRONT = { reach: 0.5, chest: 0.72, across: 0.36 };

/** The props of a scene and the hands that hold them, at the time `t`. */
export interface HoldsAt {
  /** The hold that has the prop, if any. */
  of(prop: string): Hold | undefined;
  /** The last hold that put the prop down, if any. */
  putBy(prop: string): Hold | undefined;
  /** Where a prop stands that nobody holds. */
  rest(prop: CastActor): Pick<Place, 'at' | 'facing'>;
  /** What the arms of an actor do, or undefined if they follow the body. */
  arms(holder: CastActor): ArmLayers | undefined;
  /**
   * The prop of a hold for the drawing of its holder. `node` is the prop as it
   * faces for its `side`, without its shadow.
   */
  held(hold: Hold, node: HeldProp['node']): HeldProp;
  /** 1 if a held prop faces the same way as its holder, and -1 if not. */
  side(hold: Hold): 1 | -1;
}

export function holdsAt(
  actors: readonly CastActor[],
  holds: readonly Hold[],
  rigOf: (actor: CastActor) => Rig | undefined,
  bg: Background,
  t: number,
): HoldsAt {
  const states = new Map<string, { at: Pt; facing: 1 | -1; scale: number }>();
  const bodies = new Map<string, Body & { shoulder: number }>();
  const byId = new Map(actors.map((a) => [a.id, a]));
  const propRig = (a: CastActor) => rigOf(a) as PropRig;
  const bodyFor = (a: CastActor) => {
    let body = bodies.get(a.id);
    if (!body) {
      const rig = rigOf(a) as JointedRig;
      const b = bodyOf(rig);
      bodies.set(a.id, (body = { ...b, shoulder: shoulderHeight(rig, b) }));
    }
    return body;
  };
  /** Where a holder is at a time, and how large. */
  const stateOf = (a: CastActor, time: number) => {
    const key = `${time} ${a.id}`;
    let s = states.get(key);
    if (!s) {
      const { at, facing } = actorStateAt(a, 'jointed', bg, time);
      const scale = actorScaleAt(bg, at.y) * a.settings.scale;
      states.set(key, (s = { at, facing, scale }));
    }
    return s;
  };
  const standing = (
    prop: CastActor,
    grip: PropGrip,
    at: Pt,
    facing: 1 | -1,
  ): Place => {
    const scale = actorScaleAt(bg, at.y) * prop.settings.scale;
    const g = gripPoint(propRig(prop), grip);
    return {
      at,
      facing,
      scale,
      turn: 0,
      grip: { x: at.x + facing * g.x * scale, y: at.y + g.y * scale },
    };
  };
  const carryOf = (h: Hold, side: 1 | -1): Carry => {
    const rig = propRig(h.prop);
    const k = h.prop.settings.scale / h.holder.settings.scale;
    const pose = h.action.pose ?? holdPose(rig);
    const reach = (0.95 * bodyFor(h.holder).shoulder) / k;
    const grip = gripFor(rig, h.action.grip, pose, reach);
    const drawn = side * deg(grip.angle);
    // The angle in the data is for the pose in the data.
    const angle =
      (pose === holdPose(rig) ? rig.hold?.angle : undefined) ??
      DEFAULT_ANGLE[pose];
    const turn = angle === undefined ? 0 : wrapped(deg(angle) - drawn);
    const g = gripPoint(rig, grip);
    const box = boxOf(rig);
    let below = 0;
    for (const x of [box.x, box.x + box.width])
      for (const y of [box.y, box.y + box.height])
        below = Math.max(
          below,
          rotate({ x: side * (x - g.x), y: y - g.y }, turn).y,
        );
    return { pose, grip, turn, handle: drawn + turn, below: below * k };
  };
  /** How far the prop is from how it was taken to how it is carried. */
  const carried = (h: Hold, time: number) =>
    h.action.t <= 0 ? 1 : ramp(h.grab, h.grab + RAISE_TIME, time);
  /** The turn of the prop in the pixels of its holder. */
  const turnAt = (h: Hold, o: Holding, facing: 1 | -1, time: number) => {
    const turn = lerp(facing * o.from.turn, o.carry.turn, carried(h, time));
    return h.given ? turn : turn * (1 - ramp(h.put, h.end, time));
  };

  const holdings = new Map<Hold, Holding>();
  const holdingOf = (h: Hold): Holding => {
    let result = holdings.get(h);
    if (result) return result;
    const own = holds.filter((o) => o.prop.id === h.prop.id);
    const i = own.indexOf(h);
    const last = own[i - 1];
    const start = stateOf(h.holder, h.grab);
    let from: Place;
    if (last?.given) from = holdingOf(last).to;
    else {
      const { at, facing } = last ? holdingOf(last).to : h.prop;
      from = standing(h.prop, carryOf(h, 1).grip, at, facing);
    }
    const side = (from.facing * start.facing) as 1 | -1;
    result = { side, from, to: from, carry: carryOf(h, side) };
    holdings.set(h, result);
    if (h.end < Infinity) result.to = endOf(h, result, own[i + 1]);
    return result;
  };
  /** Where a hold ends: in another hand, or on the ground. */
  const endOf = (h: Hold, o: Holding, next: Hold | undefined): Place => {
    const { at, facing, scale } = stateOf(h.holder, h.end);
    const body = bodyFor(h.holder);
    const propFacing = (o.side * facing) as 1 | -1;
    if (h.given && next) {
      const taker = stateOf(next.holder, h.end);
      const chest = (s: typeof taker, a: CastActor) =>
        s.at.y - FRONT.chest * bodyFor(a).shoulder * s.scale;
      const same = next.holder.id === h.holder.id;
      const ground = (at.y + taker.at.y) / 2;
      return {
        at: { x: at.x, y: ground },
        facing: propFacing,
        scale: actorScaleAt(bg, ground) * h.prop.settings.scale,
        turn: facing * turnAt(h, o, facing, h.end),
        grip: {
          x: same
            ? at.x + facing * FRONT.across * body.leg * scale
            : (at.x + taker.at.x) / 2,
          y:
            (chest({ at, facing, scale }, h.holder) +
              chest(taker, next.holder)) /
            2,
        },
      };
    }
    if (h.action.to)
      return standing(h.prop, o.carry.grip, h.action.to, propFacing);
    // A little in front of the actor, so that the prop is drawn over the feet.
    const y = at.y + 2;
    const grip = gripPoint(propRig(h.prop), o.carry.grip);
    const size = actorScaleAt(bg, y) * h.prop.settings.scale;
    const x =
      at.x +
      facing * FRONT.reach * body.leg * scale -
      propFacing * grip.x * size;
    return standing(h.prop, o.carry.grip, { x, y }, propFacing);
  };

  /** A point on the ground layer in the pixels of a holder. */
  const inRig = (a: CastActor, p: Pt): Pt => {
    const s = stateOf(a, t);
    return {
      x: ((p.x - s.at.x) * s.facing) / s.scale,
      y: (p.y - s.at.y) / s.scale,
    };
  };

  const putBy = (prop: string) =>
    holds.findLast((h) => h.prop.id === prop && h.end <= t);

  /** The chest of a jointed character that stands. */
  const chestOf = (a: CastActor): Pt => {
    const { at, scale } = stateOf(a, t);
    return { x: at.x, y: at.y - FRONT.chest * bodyFor(a).shoulder * scale };
  };
  /** The middle of an actor that isn't a jointed character. */
  const middleOf = (
    a: CastActor,
    { at, facing }: Pick<Place, 'at' | 'facing'>,
  ): Pt => {
    const box = boxOf(rigOf(a)!);
    const scale = actorScaleAt(bg, at.y) * a.settings.scale;
    return {
      x: at.x + facing * (box.x + box.width / 2) * scale,
      y: at.y + (box.y + box.height / 2) * scale,
    };
  };
  /** Where a prop in a hand is, near enough to point at it. */
  const inHand = (h: Hold): Pt => {
    const { from, to } = holdingOf(h);
    const spot = (p: Place, given: boolean | undefined) =>
      given ? p.grip : middleOf(h.prop, p);
    const last = holds.findLast(
      (o) => o.prop.id === h.prop.id && o.end <= h.grab,
    );
    const { facing, scale } = stateOf(h.holder, t);
    const chest = chestOf(h.holder);
    const front = {
      x: chest.x + facing * FRONT.across * bodyFor(h.holder).leg * scale,
      y: chest.y,
    };
    const between = (a: Pt, b: Pt, w: number): Pt => ({
      x: lerp(a.x, b.x, w),
      y: lerp(a.y, b.y, w),
    });
    const up = between(spot(from, last?.given), front, carried(h, t));
    return h.end === Infinity
      ? up
      : between(up, spot(to, h.given), ramp(h.put, h.end, t));
  };
  /** The point to point at on the ground layer, or null if it is missing. */
  const aimAt = (target: PointTarget): Pt | null => {
    if ('at' in target) return target.at;
    const actor = byId.get(target.actor);
    const kind = actor && rigOf(actor)?.kind;
    if (!kind) return null;
    if (kind === 'jointed') return chestOf(actor);
    if (kind !== 'prop')
      return middleOf(actor, actorStateAt(actor, kind, bg, t));
    const hold = holdOf(holds, actor.id, t);
    if (hold) return inHand(hold);
    const last = putBy(actor.id);
    return middleOf(actor, last ? holdingOf(last).to : actor);
  };

  return {
    putBy,
    of: (prop) => holdOf(holds, prop, t),
    side: (h) => holdingOf(h).side,
    rest(prop) {
      const last = putBy(prop.id);
      return last ? holdingOf(last).to : prop;
    },
    arms(holder) {
      if (!holder.arms?.length || !hasArms(rigOf(holder))) return undefined;
      const layers: ArmLayers = {};
      const push = (hand: Hand, layer: ArmLayer) =>
        (layers[hand] ??= []).push(layer);
      const own = holds
        .filter((h) => h.holder.id === holder.id)
        .sort((a, b) => a.action.t - b.action.t);
      for (const h of own) {
        const { hand, t: start } = h.action;
        if (t < start || t >= h.end + RETURN_TIME) continue;
        const { from, to, carry } = holdingOf(h);
        const raised = h.grab + RAISE_TIME;
        const reaching = ramp(start, h.grab, t) * (1 - ramp(h.grab, raised, t));
        if (start > 0 && reaching > 0 && t < h.end)
          push(hand, {
            type: 'reach',
            at: inRig(holder, from.grip),
            weight: reaching,
          });
        if (t < h.end)
          push(hand, {
            type: 'carry',
            pose: carry.pose,
            handle: carry.handle,
            below: carry.below,
            weight: carried(h, t) * (t < h.grab ? 0 : 1),
          });
        if (h.end < Infinity && t > h.put)
          push(hand, {
            type: 'reach',
            at: inRig(holder, to.grip),
            weight:
              ramp(h.put, h.end, t) * (1 - ramp(h.end, h.end + RETURN_TIME, t)),
          });
      }
      for (const a of sortedArms(holder.arms)) {
        if (a.type === 'hold' || t < a.t || t >= a.t + a.length) continue;
        if (a.type === 'wave') {
          push(a.hand, { type: 'wave', t: t - a.t, length: a.length });
          continue;
        }
        const end = a.t + a.length;
        const weight =
          ramp(a.t, a.t + GESTURE_IN, t) *
          (1 - ramp(end - GESTURE_OUT, end, t));
        if (a.type === 'gesture') {
          push(a.hand, { type: 'gesture', gesture: a.gesture, weight });
          continue;
        }
        const at = aimAt(a.target);
        if (at) push(a.hand, { type: 'point', at: inRig(holder, at), weight });
      }
      return layers.near || layers.far ? layers : undefined;
    },
    held(h, node) {
      const o = holdingOf(h);
      const rig = propRig(h.prop);
      const { facing, scale } = stateOf(h.holder, t);
      const g = gripPoint(rig, o.carry.grip);
      const start =
        h.action.t <= 0 ? 0 : 1 - ramp(h.grab, h.grab + SLIDE_TIME, t);
      const end =
        h.end === Infinity
          ? 0
          : ramp(Math.max(h.grab, h.end - SLIDE_TIME), h.end, t);
      const place = end > start ? o.to : o.from;
      return {
        actor: h.prop.id,
        node,
        grip: { x: o.side * g.x, y: g.y },
        turn: turnAt(h, o, facing, t),
        scale: h.prop.settings.scale / h.holder.settings.scale,
        hangs: o.carry.pose === 'hang',
        coversHand: rig.hold?.coversHand ?? false,
        ...((start > 0 || end > 0) && {
          loose: {
            at: inRig(h.holder, place.grip),
            scale: place.scale / scale,
            weight: Math.max(start, end),
          },
        }),
      };
    },
  };
}

const boxes = new WeakMap<Rig, NonNullable<ReturnType<typeof partBounds>>>();

/** The box of a rig that faces right and rests, in its own pixels. */
function boxOf(rig: Rig) {
  let box = boxes.get(rig);
  if (!box) {
    const { node } = drawRig(
      rig,
      rig.kind === 'prop'
        ? // In still air.
          { kind: 'prop', travel: 0, pose: { wind: 0, cycle: 0 } }
        : restClip(rig.kind).frameAt(0),
      { facing: 1 },
    );
    box = partBounds(node) ?? { x: 0, y: 0, width: 0, height: 0 };
    boxes.set(rig, box);
  }
  return box;
}
