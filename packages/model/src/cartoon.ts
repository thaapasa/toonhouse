import type { Pt } from './geometry.ts';
import type { ClipId } from './pose.ts';
import type { HoldPose } from './rig.ts';
import type { SceneSky, SceneWeather } from './sky.ts';

/**
 * The version of the cartoon format. It goes up by one when the format changes
 * so that old cartoons no longer fit it. A change that old cartoons still fit,
 * such as a new optional field, keeps the version. See "Cartoon format
 * versions" in ARCHITECTURE.md.
 */
export const CARTOON_VERSION = 2;

/**
 * The time after the last action of a scene without a set length, in
 * seconds. The renderer and the converters both need it.
 */
export const SCENE_TAIL = 4;

/** A scene is at least this long, in seconds. */
export const MIN_SCENE_LENGTH = 10;

/** The expressions of a face, in the order that the editor shows them. */
export const EXPRESSION_KINDS = [
  'neutral',
  'happy',
  'sad',
  'angry',
  'surprised',
  'scared',
  'sleepy',
] as const;

export type ExpressionKind = (typeof EXPRESSION_KINDS)[number];

/** What a cartoon is made of. The title and the sharing are kept apart. */
export interface CartoonContent {
  version: typeof CARTOON_VERSION;
  /** The characters and props of the cartoon, which its actors can use. */
  cast?: CastMember[];
  /**
   * The ids of the asset packs that the user has turned off in the asset
   * lists. It has the packs that are off, not those that are on, so that a
   * pack that is added to the library later is on. Only the lists use it: the
   * assets of these packs still work in the cartoon.
   */
  packsOff?: string[];
  scenes: Scene[];
}

/** The content of a new cartoon. */
export const emptyContent = (): CartoonContent => ({
  version: CARTOON_VERSION,
  cast: [],
  scenes: [],
});

/**
 * The preset that the user picked for each color setting, by setting id, such
 * as `{ "hair": "black" }`. A setting that it leaves out uses the preset of
 * the level above it, and in the library the first preset.
 */
export type ColorChoice = Record<string, string>;

/**
 * The option that the user picked for each piece setting, by setting id, such
 * as `{ "head": "classic" }`. A setting that it leaves out uses the option of
 * the level above it, and in the library the first option.
 */
export type PieceChoice = Record<string, string>;

/**
 * The settings of a character or a prop that the user can change. Each one
 * that is left out comes from the level above: an actor from its cast member,
 * and a cast member from the library.
 */
export interface ActorSettings {
  /** The size of the actor against the default size of the background. */
  scale?: number;
  /** Each color setting is a setting of its own. */
  colors?: ColorChoice;
  /** Each piece setting is a setting of its own. */
  pieces?: PieceChoice;
}

/**
 * A character or a prop of one cartoon, made from the library and named by
 * the user, such as "Grandma". Each actor that uses it changes with it.
 */
export interface CastMember {
  /** Unique within the cartoon. */
  id: string;
  name: string;
  asset: ActorAsset;
  settings: ActorSettings;
}

/** A background with actors on it, and a timeline for them. */
export interface Scene {
  /** Unique within the cartoon. */
  id: string;
  /** The id of a library background, or null before the user picks one. */
  background: string | null;
  actors: Actor[];
  /** The speech bubbles of the scene, both attached and free. */
  bubbles?: Bubble[];
  /** Where the camera is and how it moves. Without it, it shows the whole background. */
  camera?: SceneCamera;
  /**
   * The length of the scene in seconds, if the user has set it. Without it,
   * the scene ends a few seconds after its last action.
   */
  length?: number;
  /**
   * A random integer that the editor picks for a new scene. It places the
   * clouds, the drops and the stars, so that each scene looks a little
   * different. Without it, the renderer makes one from the id of the scene.
   */
  seed?: number;
  /** The sky and the time of day. Without it, the default sky at noon. */
  sky?: SceneSky;
  /** The weather. Without it, fair weather. */
  weather?: SceneWeather;
}

/** The library character or prop that an actor uses. */
export interface ActorAsset {
  kind: 'character' | 'prop';
  /** The id of the library asset, `<pack>/<name>`, such as `sunny/oak`. */
  id: string;
}

/** A character or a prop that the user has placed in a scene. */
export interface Actor {
  /** Unique within the scene. */
  id: string;
  /** The character or the prop. With a cast member, it is the asset of the cast member. */
  asset: ActorAsset;
  /** The id of the cast member that the actor uses, if any. */
  cast?: string;
  /**
   * Where the ground point of the actor is at the start of the scene, on the
   * ground layer, in the pixels of the background frame.
   */
  at: Pt;
  /** Which way the actor faces at the start: 1 right, -1 left. */
  facing: 1 | -1;
  /** The settings that the actor sets in this scene only. */
  overrides?: ActorSettings;
  /** The actions of the actor. The order doesn't matter, only the times. */
  actions: Action[];
  /**
   * The times when the actor talks, apart from its actions and its bubbles.
   * They don't overlap, and the order doesn't matter.
   */
  talks?: TalkSpan[];
  /**
   * How the face of the actor looks over the scene. Each expression lasts
   * until the next one, and the order doesn't matter, only the times.
   */
  expressions?: Expression[];
  /**
   * What the arms do apart from the actions of the body, such as holding a
   * prop. The arm actions of the same hand and type don't overlap, and the
   * order doesn't matter. Only the jointed characters use them.
   */
  arms?: ArmAction[];
}

/**
 * A hand by its side in the picture. The near hand is in front of the body and
 * the far one behind it, whichever way the actor faces.
 */
export type Hand = 'near' | 'far';

interface ArmActionBase {
  /** Unique within the arm actions of its actor. */
  id: string;
  /** When the arm starts to move, in seconds from the start of the scene. */
  t: number;
  hand: Hand;
}

/** An arm that waves while the body does something else. */
export interface WaveAction extends ArmActionBase {
  type: 'wave';
  /** How long the arm waves, in seconds. */
  length: number;
}

/**
 * An actor that picks up a prop, carries it and puts it down. If the action
 * starts at 0, the actor has the prop from the start. If another hand takes the
 * prop before the end, the actor gives it to that hand.
 */
export interface HoldAction extends ArmActionBase {
  type: 'hold';
  /** The id of the actor that is the prop. */
  prop: string;
  /**
   * How long the action takes with the picking up and the putting down, in
   * seconds. Without it, the actor holds the prop until the scene ends.
   */
  length?: number;
  /** The id of the grip of the prop, the first grip that suits if not set. */
  grip?: string;
  /** How the arm carries the prop, as the prop says if not set. */
  pose?: HoldPose;
  /**
   * Where the ground point of the prop goes when the actor puts it down, on
   * the ground layer, in frame pixels. In front of the actor if not set.
   */
  to?: Pt;
}

/** What an arm does in a gesture. */
export type Gesture = 'raise' | 'hip' | 'think';

/**
 * An arm that raises its hand, puts it on the hip or holds the chin while the
 * body does something else. Only a raised hand can hold a prop. The other
 * gestures don't show while the hand has one, because the prop would go through
 * the body.
 */
export interface GestureAction extends ArmActionBase {
  type: 'gesture';
  gesture: Gesture;
  /** How long the gesture takes with its start and its end, in seconds. */
  length: number;
}

/**
 * What an actor points at: the actor with the id, or a point on the ground
 * layer, in frame pixels.
 */
export type PointTarget = { actor: string } | { at: Pt };

/** An arm that points at something, and follows it if it moves. */
export interface PointAction extends ArmActionBase {
  type: 'point';
  target: PointTarget;
  /** How long the pointing takes with its start and its end, in seconds. */
  length: number;
}

export type ArmAction = WaveAction | HoldAction | GestureAction | PointAction;

/** How the face of an actor looks from `t` until its next expression. */
export interface Expression {
  /** Unique within the expressions of its actor. */
  id: string;
  /** When the face starts to change, in seconds from the start of the scene. */
  t: number;
  kind: ExpressionKind;
  /**
   * How strong the expression is, from 0 to `MAX_EXPRESSION_STRENGTH`, 1 if
   * not set. Past 1 the face goes further than the character is tuned for.
   */
  strength?: number;
}

/** The largest strength of an expression: 2, which the UI shows as 200 %. */
export const MAX_EXPRESSION_STRENGTH = 2;

/**
 * A time when an actor talks, apart from its actions. The mouth moves as if
 * the actor says words.
 */
export interface TalkSpan {
  /** Unique within the talk spans of its actor. */
  id: string;
  /** When the talking starts, in seconds from the start of the scene. */
  t: number;
  /** How long the actor talks, in seconds. */
  length: number;
}

/**
 * Something that an actor does on the timeline, from `t` until its next
 * action. An action with a clip that moves, such as a walk, follows its
 * `path`. When the actor gets to the last point, it stands still.
 */
export interface Action {
  /** Unique within its actor. */
  id: string;
  /**
   * What the action does, `clip` if not set. Only `clip` exists so far: the
   * actor plays a clip. The old cartoons stay valid when other kinds of
   * actions come, such as a change of a setting in the middle of a scene, so
   * the format version stays. But a web app that knows only `clip` can't open
   * a cartoon with another kind until it loads the new version of the app.
   */
  type?: 'clip';
  /** When the action starts, in seconds from the start of the scene. */
  t: number;
  clip: ClipId;
  /**
   * The points that a walk goes through, on the ground layer, in the pixels
   * of the background frame. Only the clips that move use it.
   */
  path?: Pt[];
  /**
   * How fast the clip plays against its normal speed, 1 if not set. A walk
   * also moves faster, so that the feet don't slide.
   */
  speed?: number;
  /**
   * Where in its clip the action starts, as a part of one loop of the clip
   * from 0 to 1, 0 if not set.
   */
  clipStart?: number;
  /**
   * Where the head of a character looks during the action. If not set, it
   * faces the same way as the body. Only the jointed characters use it.
   */
  look?: 'camera';
}

/**
 * A view of the camera on the ground layer. It has the shape of the frame, so
 * the middle point and the zoom set it.
 */
export interface CameraView {
  /** The middle of the view, in the pixels of the background frame. */
  x: number;
  y: number;
  /** 1 shows the whole background, 2 a view half as wide. */
  zoom: number;
}

/** How a camera move speeds up and slows down. */
export type CameraEasing = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';

/**
 * A camera entry: a camera move or a camera jump at `t`. It starts from where the camera is
 * at `t`, which is the view of the entry before it, or the start view. A move
 * gets to `to` after `length` seconds. A jump has no length and shows `to` at
 * once.
 */
export interface CameraEntry {
  /** Unique within the scene. */
  id: string;
  /** When the move or the jump starts, in seconds from the start of the scene. */
  t: number;
  to: CameraView;
  /** How long a move takes, in seconds. A jump has none. */
  length?: number;
  /** How a move speeds up and slows down, `ease-in-out` if not set. */
  easing?: CameraEasing;
}

/** The camera of a scene. */
export interface SceneCamera {
  /** The view at the start of the scene, the whole background if not set. */
  start?: CameraView;
  /** The moves and the jumps. They don't overlap, and the order doesn't matter. */
  entries: CameraEntry[];
}

/** The fonts that speech bubbles can use. See assets/fonts. */
export type BubbleFontId =
  | 'comic-relief'
  | 'bangers'
  | 'chewy'
  | 'indie-flower'
  | 'shantell-sans'
  | 'oooh-baby'
  | 'crafty-girls'
  | 'fondamento';

export type BubbleShape = 'speech' | 'thought' | 'shout' | 'caption';

export type BubbleBorder = 'solid' | 'dashed' | 'double' | 'wobbly' | 'none';

/**
 * A text that shows on the stage from `t` for its length. An attached bubble
 * follows its actor, and a free bubble stays at its place in the scene.
 */
export interface Bubble {
  /** Unique within the scene. */
  id: string;
  /** When the bubble shows, in seconds from the start of the scene. */
  t: number;
  /**
   * How long the bubble shows, in seconds, if the user has set it. Without
   * it, the length comes from the length of the text.
   */
  length?: number;
  /** The text. A line break in it stays in the bubble. */
  text: string;
  /** The actor that the bubble is attached to, or none for a free bubble. */
  actorId?: string;
  /**
   * Where the middle of the bubble is. For an attached bubble, an offset from
   * the ground point of the actor at the size 1 of the actor, so that it
   * grows and shrinks with the actor. For a free bubble, a point in the pixels
   * of the background frame.
   */
  at: Pt;
  /** The widest that the text gets before it wraps, in frame pixels. */
  width: number;
  shape: BubbleShape;
  tail: boolean;
  /**
   * Where the tail points, as `at` is given, if the user has moved it.
   * Without it, the tail of an attached bubble points at the head of the
   * actor, and the tail of a free bubble points down.
   */
  tailTip?: Pt;
  /** The font, if not the default font of the asset pack. */
  font?: BubbleFontId;
  /** The size of the text in frame pixels. */
  fontSize: number;
  /** The colors are CSS hex colors, such as `#1a1a1a`. */
  color: string;
  bold?: boolean;
  italic?: boolean;
  /** Shows the text in capital letters. */
  caps?: boolean;
  /** How the lines line up, `center` if not set. */
  align?: 'left' | 'center' | 'right';
  /** The height of a line against the size of the text, 1.2 if not set. */
  lineSpacing?: number;
  fill: string;
  border: BubbleBorder;
  borderColor: string;
  /** The width of the border in frame pixels. */
  borderWidth: number;
  /** Whether the bubble pops in and out, true if not set. */
  pop?: boolean;
  /**
   * Whether the actor of an attached bubble talks while the bubble shows,
   * true if not set. A free bubble has no actor to talk.
   */
  talk?: boolean;
}
