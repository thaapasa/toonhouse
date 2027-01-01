export type { Camera, SceneActor } from './background.ts';
export {
  actorScaleAt,
  clampCamera,
  drawScene,
  groundDepth,
  layerTransform,
  layerView,
  MAX_ZOOM,
  wholeBackground,
} from './background.ts';
export type {
  BubbleAnchor,
  BubbleContext,
  PlacedBubble,
} from './bubbles/bubble.ts';
export {
  bubbleEnd,
  bubbleLength,
  bubbleOffset,
  bubblePoint,
  sortedBubbles,
} from './bubbles/bubble.ts';
export {
  BUBBLE_FONTS,
  DEFAULT_BUBBLE_FONT,
  fontByFamily,
  fontFamily,
} from './bubbles/text.ts';
export {
  CAMERA_EASINGS,
  cameraAt,
  cameraBetween,
  cameraBounds,
  cameraEntryEnd,
  cameraFromBounds,
  cameraHolder,
  DEFAULT_EASING,
  ease,
  easeIntegral,
  isJump,
  pictureToGround,
  sortedCameraEntries,
  startView,
} from './camera.ts';
export type { CartoonEntry, CartoonTimeline } from './cartoon.ts';
export { cartoonTime, cartoonTimeline } from './cartoon.ts';
export type { CastActor, CastScene, Settings } from './cast.ts';
export {
  actorSettings,
  castActor,
  castMemberOf,
  castScene,
  DEFAULT_SCALE,
  fullSettings,
  mergeSettings,
} from './cast.ts';
export {
  clipOf,
  clipsFor,
  HIP_HEIGHT,
  inWind,
  restClip,
} from './clips/index.ts';
export { colorRig, presetColors, presetPatterns } from './colors.ts';
export type {
  Bounds,
  ClipShape,
  DrawNode,
  DrawOptions,
  GradientStop,
  PathStyle,
  RadialGradient,
  RigDrawing,
  RigOutline,
  VerticalGradient,
} from './draw.ts';
export { drawRig, partBounds } from './draw.ts';
export type { FullDrawnEye } from './expression.ts';
export {
  blendShape,
  browOf,
  DEFAULT_EXPRESSIONS,
  drawnEyeOf,
  expressionShape,
  eyeBase,
  eyeBoxOf,
  NO_CHANGE,
} from './expression.ts';
export { MAX_MOUTH_OPEN } from './face.ts';
export type { Interval } from './faces.ts';
export {
  EXPRESSION_BLEND,
  expressionAt,
  faceAt,
  fullExpression,
  RESTING_FACE,
  sortedExpressions,
  strengthOf,
  talkAt,
  talkIntervals,
  talkPhase,
} from './faces.ts';
export type { Library, PlacedActor, SceneFrame, WalkPreview } from './frame.ts';
export { actorKind, actorRig, sceneFrame, walkPreview } from './frame.ts';
export type { Hold } from './hold.ts';
export {
  GESTURE_IN,
  gripOfHold,
  gripsOf,
  hasArms,
  holdOf,
  holdPose,
  holdsAt,
  REACH_TIME,
  reachOf,
  sceneHolds,
  sortedArms,
} from './hold.ts';
export type { HeldProp } from './jointed/arms.ts';
export { clamp } from './math.ts';
export type { DrawEntry } from './order.ts';
export { defaultDrawOrder, drawOrder } from './order.ts';
export {
  pickedOption,
  pieceRig,
  pieceSettings,
  pieceVariants,
} from './pieces.ts';
export type { ActorState } from './scene.ts';
export {
  actionSpeed,
  actorEnd,
  actorStateAt,
  clipStartOf,
  FPS,
  isMoving,
  minSceneLength,
  sceneLength,
  sortedActions,
  walkTime,
} from './scene.ts';
export type { SkyState } from './sky.ts';
export {
  changeEnd,
  DEFAULT_SKY,
  FAIR_WEATHER,
  NOON,
  sceneSeed,
  sceneSky,
  skyStateAt,
  sortedTimeChanges,
  sortedWeatherChanges,
  startWeather,
  WEATHER_KEYS,
  weatherAt,
  windDrift,
} from './sky.ts';
export type { FallBand, SkyWeather } from './skyDraw.ts';
export {
  dayHour,
  restingSky,
  SHARED_SKY,
  skyColors,
  skyParts,
  skyWeatherAt,
} from './skyDraw.ts';
export { multiplyColor, partTint, shadeTint, tintNode } from './tint.ts';
export type { ColorChoice } from '@toonhouse/model';
