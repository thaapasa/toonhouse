// Smooth changes between the motions. The new motion plays from its start, and
// what the old one leaves behind, its place and its speed, fades out on top of
// it. The feet don't slide to their new places: they stay until they are in the
// air, or take a step of their own.
import type { ClipId, JointedMoment, Pt } from '@toonhouse/model';

import { clamp, clamp01, lerp, smoothstep } from '../math.ts';
import type { Body } from './body.ts';
import { type Arm, type BodyPose, motionPose } from './motions.ts';
import { aboveGround, type Foot, highestHip } from './walk.ts';

/**
 * How many seconds after a change the scene still tells the renderer about the
 * old clip. A walk needs most of a cycle until each foot has stepped once.
 */
export const BLEND_TIME = 1.3;
/** How long the body and the arms take to blend. */
const FADE = 0.5;
/** Sitting down and getting up take longer. */
const SLOW_FADE = 0.85;
const SLOW = new Set<ClipId>(['sit', 'crouch', 'kneel']);
/** The motions that step with each foot in turn. */
const STEPPING = new Set<ClipId>(['walk', 'run']);
/** A step of a foot that the new motion leaves on the ground. */
const STEP_TIME = 0.3;
const SECOND_STEP = 0.22;
/**
 * How long the feet wait when a crouching character kneels. The hips have to
 * come up first, or the knees would go over them.
 */
const RISE_TIME = 0.35;
/** For the speed of a pose. */
const DT = 1 / 120;
/**
 * How many changes back a blend looks. Each one doubles the work, and more
 * than two changes within the time of a blend are hard to see.
 */
export const BLEND_DEPTH = 2;

export interface Playing {
  motion: ClipId;
  /** Seconds into the clip. */
  t: number;
  since: number;
  speed: number;
  travel: number;
  before?: JointedMoment;
}

const risesToKneel = (p: Playing) =>
  p.motion === 'kneel' && p.before?.motion === 'crouch';

/** The pose of a motion as the scene plays it, blended from the one before. */
export function blendedPose(
  body: Body,
  p: Playing,
  depth = BLEND_DEPTH,
): BodyPose {
  const pose = motionPose(body, p.motion, p.t);
  const { before, since } = p;
  if (!before || since >= BLEND_TIME || depth === 0) return pose;

  const old = (back: number): BodyPose => {
    const q = blendedPose(
      body,
      {
        ...before,
        t: before.t - back * before.speed,
        since: before.since - back,
      },
      depth - 1,
    );
    return before.turned ? turned(q) : q;
  };
  const from = old(0);
  const earlier = old(DT);
  const start = motionPose(body, p.motion, p.t - since * p.speed);
  const next = motionPose(body, p.motion, p.t - (since - DT) * p.speed);

  const slow = SLOW.has(p.motion) || SLOW.has(before.motion);
  const time = slow && !risesToKneel(p) ? SLOW_FADE : FADE;
  const u = clamp01(since / time);
  const keep = 1 - smoothstep(0, 1, u);
  const carry = since * (1 - u) ** 2;
  /** A value of the new motion with the rest of the old one on top. */
  const mixed = (of: (q: BodyPose) => number, push = 0) => {
    const speed =
      (of(from) - of(earlier)) / DT - (of(next) - of(start)) / DT + push;
    return of(pose) + (of(from) - of(start)) * keep + speed * carry;
  };

  // The ground point stops and starts at once, but the body has weight: it
  // goes on for a moment, or lags behind.
  const push = (before.turned ? -before.travel : before.travel) - p.travel;
  const footNear = stepped(body, pose, from, start, p, 'footNear');
  const footFar = stepped(body, pose, from, start, p, 'footFar');
  const wanted = -mixed((q) => q.hip.y);
  const hipX = overFeet(
    body,
    mixed((q) => q.hip.x, push),
    wanted,
    [footNear.ankle, footFar.ankle],
  );
  // What lifts the body lifts the limit of a standing body too.
  const air = Math.max(
    0,
    mixed((q) => q.air ?? 0),
  );
  const highest =
    air +
    highestHip(
      body,
      hipX,
      [footNear.ankle, footFar.ankle].map((a) => ({ x: a.x, y: a.y + air })),
    );
  const arm = (key: 'armNear' | 'armFar'): Arm => {
    const reach = mixedReach(pose[key], from[key], keep);
    return {
      upper: mixed((q) => q[key].upper),
      fore: mixed((q) => q[key].fore),
      hand: mixed((q) => q[key].hand),
      open: clamp01(mixed((q) => q[key].open)),
      fist: clamp01(mixed((q) => q[key].fist ?? 0)),
      swing: clamp01(mixed((q) => q[key].swing ?? 1)),
      ...(reach && { reach }),
    };
  };
  return {
    hip: { x: hipX, y: -softMin(wanted, highest, 0.02 * body.leg * keep) },
    pelvis: mixed((q) => q.pelvis),
    spine: mixed((q) => q.spine),
    head: mixed((q) => q.head),
    breath: clamp01(mixed((q) => q.breath)),
    sway: clamp(
      mixed((q) => q.sway),
      -1.5,
      1.5,
    ),
    trail: clamp01(mixed((q) => q.trail)),
    armNear: arm('armNear'),
    armFar: arm('armFar'),
    footNear,
    footFar,
    air,
  };
}

/**
 * The place of the hips, moved forward if the front foot is too far for the leg
 * at the height `wanted`. The first step out of a seat is long for short legs,
 * and the hips would drop to the ground to reach it.
 */
function overFeet(
  body: Body,
  x: number,
  wanted: number,
  feet: readonly Pt[],
): number {
  const front = feet[0]!.x > feet[1]!.x ? feet[0]! : feet[1]!;
  const reach = 0.997 * body.leg;
  const across = Math.sqrt(Math.max(reach ** 2 - (wanted + front.y) ** 2, 0));
  return Math.max(x, front.x - across);
}

/** The smaller of two values, with a round corner where they meet. */
function softMin(a: number, b: number, round: number): number {
  if (round < 1e-3) return Math.min(a, b);
  const h = clamp01(0.5 + (b - a) / (2 * round));
  return lerp(b, a, h) - round * h * (1 - h);
}

function mixedReach(to: Arm, from: Arm, keep: number): Arm['reach'] {
  const weight =
    (to.reach?.weight ?? 0) * (1 - keep) + (from.reach?.weight ?? 0) * keep;
  const a = to.reach?.at ?? from.reach?.at;
  const b = from.reach?.at ?? a;
  if (!a || !b || weight < 1e-3) return undefined;
  return { at: { x: lerp(a.x, b.x, keep), y: lerp(a.y, b.y, keep) }, weight };
}

/** The pose of a character that faces the other way, with the same feet. */
function turned(p: BodyPose): BodyPose {
  const flip = (f: Foot): Foot => ({
    ...f,
    ankle: { x: -f.ankle.x, y: f.ankle.y },
  });
  return { ...p, footNear: flip(p.footFar), footFar: flip(p.footNear) };
}

/**
 * A foot on its way from its place in the old motion to the new one. Its
 * distance from the new motion stays as it is while the new motion has the
 * foot on the ground, so it doesn't slide, and goes away while the foot is in
 * the air. If the new motion never lifts the foot, the foot takes a step.
 */
function stepped(
  body: Body,
  pose: BodyPose,
  from: BodyPose,
  start: BodyPose,
  p: Playing,
  key: 'footNear' | 'footFar',
): Foot {
  const foot = pose[key];
  const old = from[key];
  const off: Pt = {
    x: old.ankle.x - start[key].ankle.x,
    y: old.ankle.y - start[key].ankle.y,
  };
  const pitch = old.pitch - start[key].pitch;
  const far = Math.hypot(off.x, off.y);
  if (far < 0.5 && Math.abs(pitch) < 0.01) return foot;

  // The old foot rolls off or comes down on its own, whatever happens to its
  // place.
  const settle = 1 - smoothstep(0, 0.18, p.since);
  const s0 = start[key].steps;
  if (STEPPING.has(p.motion)) {
    const u = clamp01((foot.steps - s0) / (Math.floor(s0) + 1 - s0));
    const keep = 1 - smoothstep(0, 1, u);
    return {
      ...aboveGround(body, {
        ankle: {
          x: foot.ankle.x + off.x * keep,
          y: foot.ankle.y + off.y * Math.min(keep, settle),
        },
        pitch: foot.pitch + pitch * Math.min(keep, settle),
      }),
      steps: foot.steps,
    };
  }
  // The foot that is in the air goes first, or else the one further away.
  const other = key === 'footNear' ? 'footFar' : 'footNear';
  const lift = (f: Foot) => -f.ankle.y - body.ankle;
  const distance = (k: typeof key) =>
    Math.abs(from[k].ankle.x - start[k].ankle.x) +
    10 * Math.max(0, lift(from[k]));
  const first =
    distance(key) === distance(other)
      ? key === 'footNear'
      : distance(key) > distance(other);
  const wait = (first ? 0 : SECOND_STEP) + (risesToKneel(p) ? RISE_TIME : 0);
  const u = clamp01((p.since - wait) / STEP_TIME);
  const keep = 1 - smoothstep(0, 1, u);
  const arc = Math.min(0.3 * Math.abs(off.x), 0.06 * body.leg);
  // The toes stay on the ground while the foot waits for its turn.
  const roll = first ? settle : keep;
  return {
    ...aboveGround(body, {
      ankle: {
        x: foot.ankle.x + off.x * keep,
        y: foot.ankle.y + off.y * roll - arc * Math.sin(Math.PI * u),
      },
      pitch: foot.pitch + pitch * roll,
    }),
    steps: foot.steps,
  };
}
