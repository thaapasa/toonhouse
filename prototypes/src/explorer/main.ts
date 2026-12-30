import { type TextKey, tr } from '../common/i18n.ts';
import { createPlayer } from '../common/player.ts';
import {
  Colors,
  type HairName,
  HAIRS,
  type OutfitName,
  OUTFITS,
} from './colors.ts';
import { type MotionName, MOTIONS, poseAt } from './motion.ts';
import { Explorer, headMiddle, type Pose } from './rig.ts';
import { type View, Woodland } from './woodland.ts';

const FPS = 30;

const ZOOMS = {
  whole: () => ({ x: 0, y: -468, height: 1180 }),
  upper: () => ({ x: 20, y: -700, height: 640 }),
  // From the middle of the head and the height of the hips.
  face: () => ({ x: 14, y: -477, height: 290 }),
  legs: () => ({ x: 20, y: -225, height: 560 }),
} satisfies Record<string, () => View>;
type ZoomName = keyof typeof ZOOMS;

const MOTION_KEYS: Record<MotionName, TextKey> = {
  all: 'motionAll',
  stand: 'motionStand',
  walk: 'motionWalk',
  bow: 'motionBow',
  look: 'motionLook',
  wave: 'motionWave',
};
const ZOOM_KEYS: Record<ZoomName, TextKey> = {
  whole: 'zoomWhole',
  upper: 'zoomUpper',
  face: 'zoomFace',
  legs: 'zoomLegs',
};

const OUTFIT_KEYS: Record<OutfitName, TextKey> = {
  blue: 'outfitBlue',
  green: 'outfitGreen',
  red: 'outfitRed',
  purple: 'outfitPurple',
};
const HAIR_KEYS: Record<HairName, TextKey> = {
  brown: 'hairBrown',
  black: 'hairBlack',
  blond: 'hairBlond',
  red: 'hairRed',
};

const params = new URLSearchParams(location.search);
const pick = <K extends string>(
  options: Record<K, unknown>,
  name: string,
  fallback: K,
) => {
  const value = params.get(name);
  return value !== null && value in options ? (value as K) : fallback;
};
let motion = pick<MotionName>(MOTIONS, 'motion', 'all');
let zoom = pick<ZoomName>(ZOOMS, 'zoom', 'whole');

let outfit = pick<OutfitName>(OUTFITS, 'outfit', 'blue');
let hair = pick<HairName>(HAIRS, 'hair', 'brown');
let colors = new Colors(OUTFITS[outfit], HAIRS[hair]);

const canvas = document.createElement('canvas');
document.getElementById('stage')!.append(canvas);
const g = canvas.getContext('2d', { alpha: false })!;
const [explorer, woodland] = await Promise.all([
  Explorer.load(),
  Woodland.load(),
]);

const player = createPlayer(document.getElementById('controls')!, {
  duration: MOTIONS[motion].duration,
  fps: FPS,
  render(t) {
    const pose = poseAt(MOTIONS[motion], t);
    const view = viewOf(pose, MOTIONS[motion].walk.distance(t));
    begin(view);
    woodland.draw(g, view, canvas.width / canvas.height);
    explorer.draw(g, pose, colors);
  },
});

/** Clears the canvas and sets the view. */
function begin(view: View) {
  const width = Math.round(canvas.clientWidth * devicePixelRatio);
  const height = Math.round(canvas.clientHeight * devicePixelRatio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const scale = height / view.height;
  g.setTransform(
    scale,
    0,
    0,
    scale,
    width / 2 - view.x * scale,
    height / 2 - view.y * scale,
  );
}

/** The camera moves with her, and the face view follows her head. */
function viewOf(pose: Pose, distance: number): View {
  const view = ZOOMS[zoom]();
  if (zoom !== 'face') return { ...view, x: view.x + distance };
  const head = headMiddle(pose);
  // Leave out the height of the hips, so that the head still bobs in a walk.
  return {
    ...view,
    x: view.x + head.x,
    y: view.y + head.y - pose.hip.y,
  };
}

/** A row of buttons of which one is on. */
function choices<K extends string>(
  keys: Record<K, TextKey>,
  current: K,
  onPick: (name: K) => void,
) {
  const group = document.createElement('div');
  group.className = 'choices';
  const buttons = (Object.keys(keys) as K[]).map((name) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = tr(keys[name]);
    button.setAttribute('aria-pressed', String(name === current));
    button.addEventListener('click', () => {
      for (const b of buttons) {
        b.setAttribute('aria-pressed', String(b === button));
      }
      onPick(name);
    });
    group.append(button);
    return button;
  });
  return group;
}

document.getElementById('choices')!.append(
  choices(MOTION_KEYS, motion, (name) => {
    motion = name;
    player.restart(MOTIONS[name].duration);
  }),
  choices(ZOOM_KEYS, zoom, (name) => {
    zoom = name;
  }),
  choices(OUTFIT_KEYS, outfit, (name) => {
    outfit = name;
    colors = new Colors(OUTFITS[outfit], HAIRS[hair]);
  }),
  choices(HAIR_KEYS, hair, (name) => {
    hair = name;
    colors = new Colors(OUTFITS[outfit], HAIRS[hair]);
  }),
);
