import type { ExpressionKind, Gesture, Hand } from './cartoon.ts';
import type { Pt } from './geometry.ts';
import type { HoldPose } from './rig.ts';

/**
 * The body of a cutout character at one moment, in sheet pixels, y down. The
 * origin is the ground point under the character, and the character faces +x.
 */
export interface Pose {
  /** Middle of the hips. */
  hip: Pt;
  torsoAngle: number;
  /** Rotation of the head against the torso. */
  headAngle: number;
  /** Wrists relative to the shoulders. */
  handNear: Pt;
  handFar: Pt;
  handNearAngle: number;
  handFarAngle: number;
  /** 0 is the relaxed hand, 1 the open hand. */
  handNearOpen: number;
  /** Ankles on the ground, relative to the origin. */
  footNear: Pt;
  footFar: Pt;
  footNearAngle: number;
  footFarAngle: number;
  /**
   * How much each foot turns with the shin, from 0 to 1. At 0 the foot keeps
   * its angle, as a planted foot does. At 1 the foot turns as much as the shin
   * leans from straight down, so that the ankle doesn't twist when the leg
   * swings.
   */
  footNearFollow: number;
  footFarFollow: number;
}

/**
 * How much of each expression a face shows, from 0 to 1. The weights add up
 * to 1, and a face at rest is `{ neutral: 1 }`. While one expression changes
 * into the next, the face shows some of both.
 */
export type ExpressionWeights = Partial<Record<ExpressionKind, number>>;

/**
 * The face of a character at one moment, apart from the blinks, which come
 * from the clip. The renderer builds it from the talk spans, the attached
 * bubbles and the expressions of the actor.
 */
export interface Face {
  /**
   * Whether the character talks. It is true for the whole time of the
   * talking, also while the mouth is closed between words.
   */
  talking: boolean;
  /** 0 is a closed mouth and 1 a wide open one, from the talking. */
  open: number;
  expression: ExpressionWeights;
}

/**
 * The body of a bird at one moment, in sheet pixels, y down. The origin is the
 * ground point under the bird, and the bird faces +x.
 */
export interface BirdPose {
  /** The pivot of the body, between the hips. */
  hip: Pt;
  bodyAngle: number;
  /**
   * The base of the head against the neck point on the body, along the body.
   * A bird moves its head forward and back, so this is a point and not only
   * an angle.
   */
  head: Pt;
  /** Rotation of the head against the body. */
  headAngle: number;
  /** Rotation of each wing against the body. */
  wingNearAngle: number;
  wingFarAngle: number;
  /** 0 is a folded wing, 1 an open one. */
  wingNearOpen: number;
  wingFarOpen: number;
  /** Ankles relative to the origin. */
  footNear: Pt;
  footFar: Pt;
  footNearAngle: number;
  footFarAngle: number;
  /**
   * How far the clip opens the beak, from 0 for closed to 1 for wide open,
   * such as for a squawk. The talking can open it more.
   */
  beakOpen: number;
}

/**
 * The body of a rabbit at one moment, in sheet pixels, y down. The origin is
 * the ground point under the rabbit, and the rabbit faces +x.
 */
export interface RabbitPose {
  /** The pivot of the body, the hip. */
  hip: Pt;
  bodyAngle: number;
  /** Rotation of the head against the body. */
  headAngle: number;
  /** Rotation of each ear against the head. 0 stands straight up. */
  earNearAngle: number;
  earFarAngle: number;
  /** Bottoms of the front paws, relative to the origin. */
  pawNear: Pt;
  pawFar: Pt;
  /** Heels of the hind feet, relative to the origin. */
  footNear: Pt;
  footFar: Pt;
  footNearAngle: number;
  footFarAngle: number;
}

interface FrameBase {
  /**
   * How far the character has moved forward since the start of the clip, in
   * sheet pixels. A walk in place uses this to move the ground under the feet.
   */
  travel: number;
}

/** A frame of a character. The talking and the expression come from the scene. */
interface CharacterFrameBase extends FrameBase {
  /** 0 is an open eye, 1 a closed one. */
  blink: number;
}

/** What a clip of a cutout character gives for one moment. */
export interface CutoutFrame extends CharacterFrameBase {
  kind: 'cutout';
  pose: Pose;
}

/** What a clip of a bird gives for one moment. */
export interface BirdFrame extends CharacterFrameBase {
  kind: 'bird';
  pose: BirdPose;
}

/** What a clip of a rabbit gives for one moment. */
export interface RabbitFrame extends CharacterFrameBase {
  kind: 'rabbit';
  pose: RabbitPose;
}

/**
 * The wind on a prop at one moment. The rig sets how far each bone sways in
 * full wind, so the same clip works on every prop.
 */
export interface PropPose {
  /** 0 is still air, 1 the full wind that the sway of the bones is set for. */
  wind: number;
  /**
   * Where the gusts are in their cycle, from 0 to 1. A looping clip goes
   * round a whole number of times.
   */
  cycle: number;
}

/** What a clip of a prop gives for one moment. */
export interface PropFrame extends FrameBase {
  kind: 'prop';
  pose: PropPose;
}

/**
 * The motion of a jointed character at one moment. The characters have
 * different proportions, so the clip gives only the motion and the time in it,
 * and the renderer makes the pose for the body of the rig.
 */
export interface JointedPose {
  motion: ClipId;
  /** The time in the clip, as a part of one loop from 0 to 1. */
  cycle: number;
}

/**
 * What a jointed character did right before it changed to another clip, so
 * that the renderer can blend the end of the old motion into the new one.
 */
export interface JointedMoment {
  motion: ClipId;
  /** The time in the clip at the change, in seconds. */
  t: number;
  /** How fast the clip played. */
  speed: number;
  /** How fast the character moved forward, in rig pixels a second. */
  travel: number;
  /** Whether the character turned around at the change. */
  turned: boolean;
  /** How long the motion had gone on, and what came before it, if recent. */
  since: number;
  before?: JointedMoment;
}

/** What a clip of a jointed character gives for one moment. */
export interface JointedFrame extends CharacterFrameBase {
  kind: 'jointed';
  pose: JointedPose;
  /** How the clip plays in the scene. A clip on its own leaves this out. */
  play?: {
    /** Seconds since the clip started. */
    since: number;
    speed: number;
    /** How fast the character moves forward, in rig pixels a second. */
    travel: number;
    before?: JointedMoment;
  };
  /**
   * Whether the head faces the camera, and the seconds since that changed, if
   * it has.
   */
  look?: { camera: boolean; since?: number };
  /**
   * What each arm does on top of the clip. Each layer goes over the ones
   * before it, as far as its weight says.
   */
  arms?: Partial<Record<Hand, ArmLayer[]>>;
}

/** One thing that an arm does on top of the clip, in rig pixels. */
export type ArmLayer =
  | {
      /**
       * The hand reaches for `at`, a point from the ground point of the
       * character. The body bends as far as the arm needs.
       */
      type: 'reach';
      at: Pt;
      weight: number;
    }
  | {
      type: 'carry';
      pose: HoldPose;
      /** The direction of the handle in radians, clockwise from up. */
      handle: number;
      /** How far the prop goes below the hand. */
      below: number;
      weight: number;
    }
  | { type: 'gesture'; gesture: Gesture; weight: number }
  | {
      /** The finger points at `at`, a point from the ground point. */
      type: 'point';
      at: Pt;
      weight: number;
    }
  | {
      type: 'wave';
      /** Seconds since the wave started. */
      t: number;
      length: number;
    };

export type ClipFrame =
  CutoutFrame | BirdFrame | RabbitFrame | JointedFrame | PropFrame;
/** The rig kinds, which clips work on. */
export type ClipKind = ClipFrame['kind'];

/** The ids of all clips, of every rig kind. */
export const CLIP_IDS = [
  'idle',
  'walk',
  'wave',
  'peck',
  'flap',
  'hop',
  'lookout',
  'rustle',
  'bow',
  'sit',
  'crouch',
  'dance',
  'run',
  'jump',
  'cheer',
  'laugh',
  'kneel',
] as const;

export type ClipId = (typeof CLIP_IDS)[number];

/** A motion for the rigs of one kind. The frame at `t` depends only on `t`. */
export interface Clip<F extends ClipFrame = ClipFrame> {
  id: ClipId;
  kind: F['kind'];
  /** Length in seconds. A looping clip ends where it starts. */
  duration: number;
  /**
   * A clip that doesn't loop plays once, and then the actor goes back to its
   * rest clip.
   */
  loops: boolean;
  /**
   * For a clip that moves, the seconds between the moments when the rig is
   * back on the ground, from the start of the clip. A walk that gets to its
   * last point plays on in place until the next of these. Without it, the
   * actor stops at once.
   */
  step?: number;
  frameAt(t: number): F;
}
