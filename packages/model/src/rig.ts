import type { ExpressionKind } from './cartoon.ts';
import type { Pt } from './geometry.ts';

/**
 * A part of a character: traced SVG drawings in the pixels of the part. The
 * `svg` file is the main layer, and the drawings that the renderer adds to the
 * part, such as the eyelids on the head, go with it.
 */
export interface RigPart {
  /** The SVG file of the main layer, next to the rig file. */
  svg: string;
  width: number;
  height: number;
  /** The joint that the piece rotates around. */
  pivot: Pt;
  /**
   * More layers of the part, such as the back hair and the front hair of the
   * head. They are drawn in the pixels of the part, so they move with it, and
   * each has its own entry in the draw order.
   */
  layers?: RigLayer[];
}

/** A layer of a part, other than the main layer. */
export interface RigLayer {
  /** A camelCase name, unique within the part, such as `frontHair`. */
  id: string;
  /** The SVG file, next to the rig file, the same size as the part. */
  svg: string;
}

/** The fields that every kind of rig has. */
interface RigBase {
  /**
   * The draw order of the rig, from the back to the front, as the ids of its
   * draw entries. The renderer has a default order for each rig kind. It
   * uses that if this is not set, and it puts the entries that this leaves out
   * after the entry before them in the default order.
   */
  drawOrder?: string[];
  /**
   * The colors that the user can change, such as the hair or the shirt, in
   * the order that the app shows them.
   */
  colorSettings?: ColorSetting[];
  /**
   * The color role of each color that the renderer draws, if it isn't the
   * role of the same name. The keys are the keys of `colors`, and for a
   * cutout also `sleeve` and `leg`. For example, `lid: "skin"` makes the
   * eyelids follow the skin.
   */
  colorRoles?: Record<string, string>;
}

/**
 * The colors of a rig by color role, such as `{ "hair": "#8a5a2b" }`. A role
 * is the `c-<role>` class of the paths in the SVG layers.
 */
export type RoleColors = Record<string, string>;

/** A color that the user can change, such as the hair, with its presets. */
export interface ColorSetting {
  /** A kebab-case name, unique within the rig, such as `hair`. */
  id: string;
  /**
   * The first preset is the default, and it has the colors of the drawings.
   * Saved cartoons refer to the presets by id.
   */
  presets: ColorPreset[];
}

export interface ColorPreset {
  /** A kebab-case name, unique within the setting, such as `dark-brown`. */
  id: string;
  colors: RoleColors;
  /**
   * Patterns that the app draws over the roles, such as stars on a robe.
   * The role keeps its color under the pattern.
   */
  patterns?: RolePatterns;
}

/** The patterns of a rig by color role. */
export type RolePatterns = Record<string, RolePattern>;

/** A pattern that the app draws in code over the paths of a role. */
export interface RolePattern {
  kind: PatternKind;
  color: string;
  /**
   * A second color for the details of the pattern, such as the middles of the
   * flowers. The pattern color if not set.
   */
  accent?: string;
  /**
   * The size of the pattern against its default size. A part that the rig
   * draws smaller, such as the head, needs a larger scale to match.
   */
  scale?: number;
}

export type PatternKind = 'stars' | 'flowers';

export type RigPartId =
  'head' | 'torso' | 'hand' | 'handOpen' | 'foot' | 'staff';

/**
 * A cutout character: traced pieces for the head, the torso, the hands and the
 * feet, with rubber-hose arms and legs drawn between them. The far hand and
 * foot reuse the pieces of the near ones. All lengths are in the pixels of the
 * parts sheet, which is also the unit of a pose.
 */
export interface CutoutRig extends RigBase {
  kind: 'cutout';
  parts: Record<Exclude<RigPartId, 'staff'>, RigPart> & {
    /**
     * A staff held in the near hand. The pivot is the point on the staff
     * that sits in the fist.
     */
    staff?: RigPart;
  };
  /** Joints on the torso, in torso pixels. The torso pivot is the hip middle. */
  torso: {
    neck: Pt;
    shoulderNear: Pt;
    shoulderFar: Pt;
    hipNear: Pt;
    hipFar: Pt;
  };
  /**
   * The pieces come from the sheet at different scales; these even them. The
   * torso is 1 if not set, and its joints scale with it. `hand` is the relaxed
   * hand, and the open hand has the same scale if `handOpen` is not set.
   */
  scales: {
    head: number;
    hand: number;
    foot: number;
    torso?: number;
    handOpen?: number;
  };
  /** Rotation of each hand piece against the end of the arm, in degrees. */
  hands: { relaxedAngle: number; openAngle: number };
  /** Height of the ankle above the sole, in foot pixels. */
  ankleHeight: number;
  limbs: {
    armLength: number;
    legLength: number;
    armWidth: number;
    legWidth: number;
    outlineWidth: number;
    /** A short sleeve over the top of each arm. */
    sleeve?: { color: string; length: number; extraWidth: number };
    /** The color of the legs, if not the skin, such as for trousers. */
    legColor?: string;
  };
  /** How the near hand holds the staff, if the rig has one. */
  staff?: StaffHold;
  colors: {
    outline: string;
    skin: string;
    /** Lines drawn on the face: the lash line and the mouth. */
    line: string;
    /** The eyebrows, `line` if not set. */
    brow?: string;
    /** The white of the eye. */
    eye: string;
    /** The pupil of the eye. */
    pupil: string;
    lid: string;
    mouth: string;
    tongue: string;
  };
  /**
   * Draw the near foot behind the torso, for clothes that reach the ground,
   * such as a long robe. Otherwise the near foot is drawn over the torso.
   * This sets the default draw order, so it has no effect if the rig has a
   * draw order of its own.
   */
  feetBehindTorso?: boolean;
  /** Brightness of the far arm and leg, from 0 to 1. */
  farShade: number;
  shadow: { rx: number; ry: number };
  face: CutoutFace;
  /** Fits the shared clips to the body of the character. */
  motion?: CutoutMotion;
}

/**
 * Changes that the renderer makes to every pose of the shared clips, which are
 * made for the proportions of the boy. All lengths are in sheet pixels.
 */
export interface CutoutMotion {
  /**
   * How high the hips are above the ground when the character stands. The
   * clips raise and lower the hips from this. If not set, the height that the
   * clips are made for.
   */
  hipHeight?: number;
  /** Moves the feet forward against the hips, or back if negative. */
  feetOffset?: number;
  /**
   * Moves the whole character up, or down if negative, so that the soles touch
   * the ground. The shadow stays on the ground.
   */
  groundOffset?: number;
}

/**
 * A staff in the near hand. The clips move the hands for the proportions of
 * the boy, so the rig moves the near hand to where it holds the staff. The
 * hand stays a fist, also when a clip opens it, and the staff stays upright
 * apart from the lean of the torso and a part of the turn of the hand.
 */
export interface StaffHold {
  /** The near wrist against the near shoulder, when standing. */
  hold: Pt;
  /** How much of the motion of the near hand in the clip to keep, 0 to 1. */
  follow: number;
  /**
   * How much the staff turns with the hand angle of the clip. A negative
   * value turns it the other way, so that the top tips forward when the clip
   * tips an open hand back, as in the wave.
   */
  turn: number;
  /** Rotation of the fist, in degrees. 0 is the relaxed hand hanging down. */
  handAngle: number;
  /** The point in the fist that the staff goes through, in hand pixels. */
  grip: Pt;
  scale: number;
}

/**
 * An eye that the renderer draws whole, in head pixels: the white, the pupil
 * and the lines of the eye. The head SVG has no eye of its own.
 */
export interface DrawnEye {
  /** The whole eye as a closed path, in the `eye` color. The pupil is clipped to it. */
  shape: string;
  /** The pupil, or the iris with the pupil, as a closed path at rest. */
  pupil: string;
  /**
   * The colored ring around the pupil, as a closed path in the `iris` color,
   * drawn under the pupil. If not set, the eye has only the pupil.
   */
  iris?: string;
  /** The light in the eye, as a closed path in the `eye` color, over the pupil. */
  glint?: string;
  /** The middle of the pupil at rest. It grows around this point. */
  pupilAt: Pt;
  /**
   * The lines of the eye, such as its outline, as round-capped strokes in the
   * `line` color. The lids cover them.
   */
  lines: { d: string; width: number }[];
  /**
   * How much the eye grows at `eyeOpen` 1, along x and along y, against its
   * size. 0.1 along x and 0.3 along y if not set.
   */
  grow?: Partial<Pt>;
  /** How much the pupil grows at `pupilSize` 1, against its size. 0.4 if not set. */
  pupilGrow?: number;
  /**
   * How far the pupil moves at `lookX` and `lookY` 1, in head pixels. If not
   * set, a part of the size of the `eye` box.
   */
  reach?: Partial<Pt>;
  /**
   * Moves the whole eye on the face, in head pixels, with the box of the eye,
   * `shutY` and `eyeClip`. No move if not set.
   */
  offset?: Partial<Pt>;
  /**
   * The size of the whole eye along x and along y, around the middle of the
   * box of the eye, with the box, `shutY` and `eyeClip`. 1 if not set.
   */
  scale?: Partial<Pt>;
  /** The size of the pupil around `pupilAt`. 1 if not set. */
  pupilScale?: number;
  /** A factor for the width of every line of the eye. 1 if not set. */
  lineScale?: number;
  /**
   * Moves the pupil inside the eye at rest, in head pixels. The pupil stays
   * clipped to the eye. No move if not set.
   */
  pupilOffset?: Partial<Pt>;
}

/** An eye with lids drawn in code, in head pixels. */
export interface EyeFace {
  /**
   * The box of the eye as an ellipse. The lids move from its top and bottom to
   * `shutY`, and are clipped to it.
   */
  eye: { cx: number; cy: number; rx: number; ry: number };
  /**
   * The outline of the eye as SVG path data, for an eye that an ellipse does
   * not fit, such as one with an eyeliner wing. If it is set, the lids are
   * clipped to it instead of to `eye`.
   */
  eyeClip?: string;
  /** Where the lids meet when the eye is closed. */
  shutY: number;
  /**
   * The line along the edge of the upper lid: its width, and how far its
   * middle hangs down when the eye is shut. The default fits the pixels of a
   * traced head, so a head with more pixels needs higher values.
   */
  lash?: { width: number; sag: number };
  /**
   * The eye that the renderer draws. The heads have no eyes of their own, and
   * the heads of cutouts and rabbits have no mouths either.
   */
  eyeDrawing: DrawnEye;
  /**
   * The eyebrow, which the renderer draws above the eye. A field that is not
   * set gets a default from the size of the eye. `false` if the brows are a
   * part of the drawing of the head, such as bushy brows, and the renderer
   * draws none. The expression then shows only in the eyes and the mouth.
   */
  brow?: (Partial<Omit<BrowFace, 'at'>> & { at?: Partial<Pt> }) | false;
  /**
   * How each expression looks on this face, where it differs from the
   * default of the renderer. A field that is not set keeps the default.
   */
  expressions?: Partial<Record<ExpressionKind, Partial<ExpressionShape>>>;
}

/**
 * An eyebrow drawn in code in the color of the `brow` role, in head pixels: a
 * curved stroke, or a tufted shape if it is bushy. An expression raises and
 * tilts it.
 */
export interface BrowFace {
  /** The middle of the brow at rest. */
  at: Pt;
  length: number;
  /**
   * How far the brow turns from level at rest, in degrees. A positive angle
   * turns the front end down.
   */
  angle: number;
  /** How far the middle of the brow bulges up from the line of its ends. */
  arch: number;
  /** The width of the stroke. */
  width: number;
  /**
   * How bushy the brow is, from 0 to 1. A bushy brow tapers to the outer end
   * and has tufts of hair along the upper edge. 0, or not set, is a plain
   * stroke.
   */
  bushy?: number;
  /** How far the brow moves up at `browRaise` 1. */
  raise: number;
  /** How far the brow turns at `browTilt` 1, in degrees. */
  tilt: number;
}

/**
 * How a face changes in one expression, against the face at rest. Each field
 * goes from -1 to 1, or from 0 to 1 where only one way makes sense, and the
 * face sets how far 1 goes, such as `BrowFace.raise`.
 */
export interface ExpressionShape {
  /** Moves the brow up, or down if negative. */
  browRaise: number;
  /** Turns the front end of the brow down, as in anger, or up if negative. */
  browTilt: number;
  /** Lowers the upper lid, from 0 to 1, as in sleep. */
  lidDroop: number;
  /**
   * Slants the edge of the upper lid down to the front, as in anger, or down
   * to the back if negative, as in sadness.
   */
  lidTilt: number;
  /** Raises the lower lid, from 0 to 1, as in a happy squint. */
  lidRaise: number;
  /** Moves the corners of the mouth up into a smile, or down if negative. */
  smile: number;
  /** Opens the mouth or the beak, from 0 to 1. */
  open: number;
  /** Makes the mouth wider, or narrower if negative. */
  width: number;
  /** Opens a drawn eye wider, or narrows it if negative. */
  eyeOpen: number;
  /** Makes the pupil of a drawn eye larger, or smaller if negative. */
  pupilSize: number;
  /** Moves the pupil of a drawn eye to the front, or to the back if negative. */
  lookX: number;
  /** Moves the pupil of a drawn eye down, or up if negative. */
  lookY: number;
}

/** The parts of the face that are drawn in code, in head pixels. */
export interface CutoutFace extends EyeFace {
  mouth: {
    back: Pt;
    front: Pt;
    /** Control point of the upper lip curve. */
    control: Pt;
    /** How far the lower lip drops when the mouth is fully open. */
    openDepth: number;
    /**
     * How far the back corner moves up at `smile` 1, and down at -1. A
     * quarter of the width of the mouth if not set.
     */
    smile?: number;
    /**
     * The width of the lip line at the back corner and at the front corner,
     * so that the line can taper like a traced one. 5 at an end that is not
     * set.
     */
    lineWidth?: { back?: number; front?: number };
    tongue: {
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      /** How far the tongue moves down and grows when fully open. */
      drop: number;
      grow: number;
    };
  };
}

export type BirdPartId = 'head' | 'body' | 'wing' | 'wingOpen' | 'foot';

/**
 * A bird: traced pieces for the head, the body with the tail, the wings and
 * the feet. The neck and the legs are drawn in code. Each leg has two straight
 * bones, a feathered thigh and a bare shank, with the joint between them
 * bending backwards. All lengths are in the pixels of the parts sheet, which is
 * also the unit of a pose.
 */
export interface BirdRig extends RigBase {
  kind: 'bird';
  parts: Record<BirdPartId, RigPart>;
  /**
   * Joints on the body, in body pixels. The body pivot is between the hips.
   * The shoulders are where the wings turn.
   */
  body: {
    neck: Pt;
    shoulderNear: Pt;
    shoulderFar: Pt;
    hipNear: Pt;
    hipFar: Pt;
  };
  scales: { head: number; wing: number; wingOpen: number; foot: number };
  /** Rotation of each wing piece against the body, in degrees. */
  wings: { foldedAngle: number; openAngle: number };
  /**
   * The neck that joins the head to the body. Without it, the head piece
   * covers the joint by itself.
   */
  neck?: { width: number };
  /** Height of the ankle above the sole, in foot pixels. */
  ankleHeight: number;
  legs: {
    thighLength: number;
    shankLength: number;
    thighWidth: number;
    shankWidth: number;
  };
  outlineWidth: number;
  colors: {
    outline: string;
    /** The feathers, for the neck, the eyelids and the thighs. */
    feathers: string;
    /**
     * The thighs, if not the feathers, such as when the head has a color of
     * its own that the body doesn't share.
     */
    thigh?: string;
    /** The neck, if not the feathers, such as the body color of a duck. */
    neck?: string;
    leg: string;
    line: string;
    /** The eyebrows, `line` if not set. */
    brow?: string;
    /** The white of the eye. */
    eye: string;
    /** The pupil of the eye. */
    pupil: string;
    beak: string;
    mouth: string;
  };
  /** Brightness of the far wing and leg, from 0 to 1. */
  farShade: number;
  shadow: { rx: number; ry: number };
  face: BirdHead;
}

/** The parts of a bird's face that are drawn in code, in head pixels. */
export interface BirdHead extends EyeFace {
  /**
   * The lower half of the beak. It turns down around `hinge` to open the
   * beak, and the inside of the mouth shows between the halves.
   */
  beak: {
    /** The back corner of the beak, where the lower half turns. */
    hinge: Pt;
    /**
     * The line between the halves is a quadratic curve from `hinge` through
     * `control` to `end`, under the tip of the upper half.
     */
    control: Pt;
    end: Pt;
    /** The lower half as SVG path data, closed, along the same line. */
    lower: string;
    openAngle: number;
  };
}

export type RabbitPartId = 'head' | 'ear' | 'body' | 'paw' | 'foot';

/**
 * A rabbit: traced pieces for the head, an ear, the body with the haunch and
 * the tail, a front paw and a long hind foot. Both ears use the same piece,
 * and so do both front paws and both hind feet. The front legs and the hind
 * legs are drawn in code. A hind leg has two bones from the hip to the heel,
 * with the knee bending forwards, and the long foot is the third bone. All
 * lengths are in the pixels of the parts sheet, which is also the unit of a
 * pose.
 */
export interface RabbitRig extends RigBase {
  kind: 'rabbit';
  parts: Record<RabbitPartId, RigPart>;
  /**
   * Joints on the body, in body pixels. The body pivot is the hip, in the
   * middle of the haunch.
   */
  body: {
    neck: Pt;
    shoulderNear: Pt;
    shoulderFar: Pt;
    hipNear: Pt;
    hipFar: Pt;
  };
  /**
   * Points along the bottom of the body, in body pixels, a little inside the
   * outline. The clips are made for the bunny, and a body of another shape,
   * such as one with a long tail, can go into the ground when a clip tips it.
   * If one of these points would go below the ground, the renderer lifts the
   * body until it is on the ground, and the hind legs stretch to the feet.
   */
  groundPoints?: Pt[];
  /** The roots of the ears on the head, in head pixels. */
  ears: { near: Pt; far: Pt };
  scales: { head: number; ear: number; paw: number; foot: number };
  /** Height of the heel above the sole, in foot pixels. */
  heelHeight: number;
  /** Height of the wrist above the bottom of the paw, in paw pixels. */
  wristHeight: number;
  legs: {
    /** A front leg is a rubber hose of this length. */
    armLength: number;
    armWidth: number;
    thighLength: number;
    shankLength: number;
    shankWidth: number;
  };
  outlineWidth: number;
  colors: {
    outline: string;
    fur: string;
    /** The front of the front legs and the inside of the hind legs. */
    belly: string;
    line: string;
    /** The eyebrows, `line` if not set. */
    brow?: string;
    /** The white of the eye. */
    eye: string;
    /** The pupil of the eye. */
    pupil: string;
    mouth: string;
    tongue: string;
    teeth: string;
  };
  /** Brightness of the far ear and legs, from 0 to 1. */
  farShade: number;
  shadow: { rx: number; ry: number };
  face: RabbitHead;
}

/** The parts of a rabbit's face that are drawn in code, in head pixels. */
export interface RabbitHead extends EyeFace {
  /**
   * The upper lip is a smile line. An open mouth is the same curve closed by a
   * lower curve that drops by up to `openDepth`.
   */
  mouth: {
    back: Pt;
    front: Pt;
    control: Pt;
    openDepth: number;
    /**
     * How far the back corner moves up at `smile` 1, and down at -1. A
     * quarter of the width of the mouth if not set.
     */
    smile?: number;
    /** The two front teeth, as SVG path data, under the upper lip. */
    teeth: string;
  };
}

export type JointedPartId =
  | 'head'
  | 'headFront'
  | 'torso'
  | 'skirt'
  | 'cloak'
  | 'arm'
  | 'leg'
  | 'foot'
  | 'hand'
  | 'handOpen'
  | 'handHold'
  | 'handPoint';

/**
 * A jointed character: a person with drawn arms, legs and clothes that bend.
 * The sleeve and the trouser leg are one piece each, drawn hanging straight
 * down, and the renderer bends their paths at the elbow and the knee. The far
 * arm, leg, hand and foot reuse the pieces of the near ones.
 *
 * The points on a piece are in the pixels of the piece. The lengths and the
 * points of the body are in rig pixels, the unit of the drawing.
 */
export interface JointedRig extends RigBase {
  kind: 'jointed';
  /**
   * The pieces that the user can change, such as the head, in the order that
   * the app shows them. Every option keeps the color settings of the rig.
   */
  pieceSettings?: PieceSetting[];
  /**
   * The pivot of each part is the joint that it hangs from: the neck of the
   * heads, the waist of the torso, the hip of the skirt and the leg, the clasp
   * of the cloak, the shoulder, the ankle and the wrist.
   *
   * `headFront` faces the camera. The heads have no eyes, brows or mouth,
   * because the renderer draws them. `skirt` is what hangs from the hips over
   * the legs, such as a surcoat or the lower part of a robe. `handHold` is a
   * fist around a handle. `handPoint` points to the right with the thumb up.
   * Without it, the character points with the relaxed hand.
   */
  parts: Record<
    'head' | 'headFront' | 'torso' | 'arm' | 'foot' | 'hand' | 'handOpen',
    RigPart
  > &
    Partial<
      Record<'skirt' | 'cloak' | 'leg' | 'handHold' | 'handPoint', RigPart>
    >;
  /**
   * Rig pixels for each pixel of a part, or apart along x and y, such as to
   * make a sleeve thinner. 1 for a part that is not set.
   */
  scales: Partial<Record<JointedPartId, number | Pt>>;
  torso: {
    neck: Pt;
    shoulderNear: Pt;
    shoulderFar: Pt;
    /** Where the cloak hangs from. */
    cloak?: Pt;
  };
  /** The cape that covers the near shoulder, for a rig that has one. */
  cape?: JointedCape;
  hips: {
    /** The pivot of the torso against the near hip joint, in rig pixels. */
    waist: Pt;
    /** The far hip joint and the ground under the far foot, against the near. */
    far: Pt;
    /** The length of the bend at the waist, in rig pixels. */
    bend: number;
  };
  /** The joints along the arm, below its pivot, the shoulder. */
  arm: { elbow: Pt; wrist: Pt; bend: number };
  /** The joints along the leg, below its pivot, the hip. */
  leg: JointedLeg;
  /**
   * The points of the sole that the foot rolls on. `toe` is the lowest point of
   * the tip when the heel is up. Without it, the tip can dip into the ground.
   */
  foot: { heel: Pt; ball: Pt; toe?: Pt };
  hands: {
    hand: JointedHand;
    handOpen: JointedHand;
    handHold?: JointedHand;
    handPoint?: JointedHand;
  };
  skirt?: JointedSkirt;
  /**
   * The cloth and the hair that hang from their part, by the part and the
   * layer, such as `cloak`, `head.beard` or `headFront.beard`.
   */
  hanging?: Record<string, Hanging>;
  colors: {
    outline: string;
    skin: string;
    /** Lines drawn on the face: the lash line and the mouth. */
    line: string;
    /** The eyebrows, `line` if not set. */
    brow?: string;
    /** The white of the eye. */
    eye: string;
    iris: string;
    pupil: string;
    lid: string;
    /** The lower lip. */
    lip: string;
    /** The inside of the open mouth. */
    mouth: string;
    tongue: string;
    teeth: string;
  };
  /** Brightness of the far arm and leg, from 0 to 1. */
  farShade: number;
  /** The soft shadow under each foot. */
  shadow: { rx: number; ry: number };
  /** The face of the side view, on `head`. */
  face: JointedFace;
  /** The face that looks at the camera, on `headFront`. */
  faceFront: JointedFrontFace;
  /** How the face slides over the head as it turns to the camera. */
  turn: Record<'side' | 'front', HeadTurn>;
}

/**
 * A cape over the near shoulder. A rig that has it draws the near arm a second
 * time, as the entry `armFront` of the draw order, so that a raised arm covers
 * the head while the cape still covers the shoulder.
 */
export interface JointedCape {
  /**
   * The outline of the cape, in the pixels of the `cloak`. The cape must be a
   * layer that doesn't hang.
   */
  outline: Pt[];
  /**
   * The back and the front edge of the forearm, in the pixels of the `arm`, from
   * below the folds of the elbow to the end. The forearm goes in front of the
   * cape.
   */
  forearm: { back: [Pt, Pt]; front: [Pt, Pt] };
}

/**
 * The joints along the leg piece. For a rig without a leg piece, such as under
 * a robe, they are in rig pixels from the hip.
 */
export interface JointedLeg {
  knee: Pt;
  ankle: Pt;
  /** The length of the bend at the knee, in rig pixels. */
  bend: number;
}

/** How a hand piece fits the end of the arm. */
export interface JointedHand {
  /**
   * The turn of the piece that makes it hang straight down, in degrees. 180
   * for a hand that is drawn with the fingers up.
   */
  angle: number;
  /** Where the hand holds a prop, in the pixels of the piece. */
  grip?: {
    at: Pt;
    /**
     * The direction of the handle through the hand in degrees, clockwise. 0
     * when the handle points up in the piece.
     */
    angle: number;
  };
}

/** A piece of a character that the user can change, such as the head. */
export interface PieceSetting {
  /** A kebab-case name, unique within the rig, such as `head`. */
  id: string;
  /**
   * The first option is the default. It is the rig as it is, so it has only an
   * id. Saved cartoons refer to the options by id.
   */
  options: PieceOption[];
}

/**
 * The fields of a rig that an option changes key by key. A key that the option
 * leaves out stays as it is in the rig, and null removes it.
 */
interface MergedPatch {
  parts?: Partial<Record<JointedPartId, RigPart | null>>;
  scales?: Partial<Record<JointedPartId, number | Pt | null>>;
  hanging?: Record<string, Hanging | null>;
  colors?: Partial<Record<keyof JointedRig['colors'], string | null>>;
}

/** The fields that an option replaces whole. Null removes an optional one. */
type ReplacedField = Exclude<
  keyof JointedRig,
  keyof MergedPatch | 'kind' | 'colorSettings' | 'pieceSettings'
>;
type ReplacedPatch = {
  [K in ReplacedField]?: undefined extends JointedRig[K]
    ? JointedRig[K] | null
    : JointedRig[K];
};

/** One choice for a piece, as the changes that it makes to the rig. */
export interface PieceOption extends MergedPatch, ReplacedPatch {
  /** A kebab-case name, unique within the setting, such as `wise`. */
  id: string;
}

/**
 * A skirt, a robe or the lower part of a coat. It hangs down from the hips
 * when the character bows, lies over the thighs when it sits, and gets as wide
 * as the legs need when it walks.
 */
export interface JointedSkirt {
  /** The edges at rest, each from the hips to the hem. */
  back: [Pt, Pt];
  front: [Pt, Pt];
  /** Half the width of a leg under the cloth with some room, in rig pixels. */
  legRoom: number;
}

/** How a cloth or hair hangs from its part. */
export interface Hanging {
  /** Where it starts to hang free, in the pixels of the part. */
  from: Pt;
  /** The free end. */
  to: Pt;
  /**
   * How much the free end turns to straight down when the part turns, from 0
   * for stiff to 1 for loose.
   */
  hang: number;
  /** How far the free end swings with the steps, in degrees. */
  sway?: number;
  /** How far the free end goes back in a walk, in degrees. */
  trail?: number;
  /** How far it moves down when the mouth is open, for a beard, in rig pixels. */
  talk?: number;
}

/** The mouth of a jointed character, in head pixels. */
export interface JointedMouth {
  /** The back corner in the side view, and the left corner in the front view. */
  back: Pt;
  /** The lips in the side view, and the right corner in the front view. */
  front: Pt;
  /** Control point of the line between the lips. */
  control: Pt;
  /** How far the lower lip drops when the mouth is fully open. */
  openDepth: number;
  /** How far the corners move up at `smile` 1. A fifth of the width if not set. */
  smile?: number;
  lineWidth: number;
  /** How thick the lower lip is in the middle. No drawn lip if not set. */
  lip?: number;
}

/** The parts of the side view of the face that are drawn in code. */
export interface JointedFace extends EyeFace {
  mouth: JointedMouth;
}

/** The parts of a face to the camera that are drawn in code. */
export interface JointedFrontFace {
  /**
   * The eye on the left and on the right in the picture. The nose is the
   * front of both, so an angry brow turns down towards the nose.
   */
  eyes: [EyeFace, EyeFace];
  mouth: JointedMouth;
}

/**
 * The ellipse of the face on a head, and how far it slides towards the other
 * view before the drawings change, in head pixels.
 */
export interface HeadTurn {
  at: Pt;
  rx: number;
  ry: number;
  slide: number;
}

/**
 * A prop that stands in a scene, such as a tree or a bush: a small tree of
 * bones, each with a part. The pivot of the part of the root bone is the
 * ground point of the prop. All lengths are in the pixels of the parts, which
 * are also the unit of the drawing.
 */
export interface PropRig extends RigBase {
  kind: 'prop';
  /** The parts by id. Several bones can carry the same part. */
  parts: Record<string, RigPart>;
  /**
   * The bones, each after its parent. The first one is the root. The default
   * draw order draws the bones in this order, from the back to the front.
   */
  bones: PropBone[];
  shadow?: { rx: number; ry: number };
  /**
   * Where a character can hold the prop. The first grip is the default. A prop
   * without grips is held in the middle.
   */
  grips?: PropGrip[];
  /** How a character carries the prop, in front of it if not set. */
  hold?: PropHold;
}

/**
 * How an arm carries a prop: `up` with the handle in a raised fist, as a sword
 * or a torch, `front` in front of the body, `hang` down from the hand, as a
 * lantern, and `staff` upright with its end on the ground.
 */
export type HoldPose = 'up' | 'front' | 'hang' | 'staff';

export interface PropHold {
  pose: HoldPose;
  /**
   * Where the working end of the prop points while it is carried, in degrees
   * clockwise from up, for a character that faces right. If not set, a prop
   * that is held `up` leans forward, a `staff` points up, and the others stay
   * as they are drawn.
   */
  angle?: number;
  /** Whether the prop covers the hand, as a shield does. */
  coversHand?: boolean;
}

/** A point of a prop that a hand closes around. */
export interface PropGrip {
  /** A kebab-case name, unique within the rig, such as `handle`. */
  id: string;
  /** The point in the hand, in the pixels of the part of the root bone. */
  at: Pt;
  /**
   * The direction of the handle in degrees, clockwise. 0 when the handle
   * points up in the drawing.
   */
  angle: number;
}

/** A bone of a prop, with the part that it carries. */
export interface PropBone {
  /** A camelCase name, unique within the rig. It is also the slot id. */
  id: string;
  part: string;
  /** The parent bone. The root bone has none. */
  parent?: string;
  /**
   * Where the pivot of the part is, in the pixels of the part of the parent
   * bone. The root bone has its pivot at the ground point.
   */
  at?: Pt;
  /** The size of the part against the parent part. 1 if not set. */
  scale?: number;
  /** How much the bone moves in the wind of the `rustle` clip. */
  sway?: PropSway;
}

/** The motion of a bone in full wind. */
export interface PropSway {
  /** How far the bone turns each way, in degrees. */
  angle: number;
  /**
   * How much the part squashes along the bone, as a share of its height,
   * such as 0.03. The part widens as much as it gets shorter.
   */
  squash?: number;
}

export type Rig = CutoutRig | BirdRig | RabbitRig | JointedRig | PropRig;
export type RigKind = Rig['kind'];
/**
 * A part of any rig. The parts of a prop have the names that its rig gives
 * them, so this is any string.
 */
export type PartId =
  RigPartId | BirdPartId | RabbitPartId | JointedPartId | (string & {});
