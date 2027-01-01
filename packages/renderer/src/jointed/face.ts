// The face of a jointed character in the side view and to the camera, and the
// turn of the head between the two.
import type {
  ExpressionShape,
  EyeFace,
  Face,
  JointedMouth,
  JointedRig,
  Pt,
} from '@toonhouse/model';

import type { DrawNode } from '../draw.ts';
import { fmt } from '../drawKit.ts';
import { blendShape } from '../expression.ts';
import {
  blinkAt,
  brow,
  eyeNodes,
  MOUTH_OPENS,
  mouthDrop,
  mouthOpen,
} from '../face.ts';
import { deg, smoothstep } from '../math.ts';

export type HeadView = 'side' | 'front';

/** When the drawings of the head change in a turn, behind closed eyes. */
const SWAP = 0.2;
const SETTLE = 0.45;

export interface Look {
  view: HeadView;
  /** How far the face has slid towards the other view, from 0 to 1. */
  turn: number;
  /** The size of the head along x and y, a little smaller in the turn. */
  stretch: Pt;
  blink: number;
  /** The extra lean of the head. */
  tilt: number;
  /** How far the hair swings back. */
  sway: number;
}

/** The head `since` seconds after it started to turn, or at rest without it. */
export function lookAt(camera: boolean, since?: number): Look {
  const lean = deg(1.5);
  if (since === undefined || since >= 0.7) {
    return {
      view: camera ? 'front' : 'side',
      turn: 0,
      stretch: { x: 1, y: 1 },
      blink: 0,
      tilt: camera ? lean : 0,
      sway: 0,
    };
  }
  const s = since;
  const swapped = s >= SWAP;
  const squash =
    smoothstep(SWAP - 0.12, SWAP, s) * (1 - smoothstep(SWAP, SWAP + 0.2, s));
  return {
    view: swapped === camera ? 'front' : 'side',
    turn: swapped
      ? 1 - smoothstep(SWAP - 0.12, SETTLE, s)
      : smoothstep(0, SWAP + 0.1, s),
    stretch: { x: 1 - 0.03 * squash, y: 1 - 0.025 * squash },
    blink: blinkAt(s, [SWAP - 0.08]),
    tilt:
      deg(2.5) * squash +
      lean * (camera ? smoothstep(0.1, 0.6, s) : 1 - smoothstep(0, 0.4, s)),
    sway:
      (camera ? 1 : -1) *
      smoothstep(0.05, 0.25, s) *
      (1 - smoothstep(0.3, 0.7, s)),
  };
}

/** How open the mouth of the face is, from 0 to 1 or a little more. */
export const openness = (rig: JointedRig, face: Face) =>
  mouthOpen(blendShape(rig.face, face.expression).open, face.open);

/** The eyes, the brows and the mouth, in the pixels of the head of the view. */
export function faceNodes(
  rig: JointedRig,
  view: HeadView,
  blink: number,
  face: Face,
): DrawNode[] {
  const { colors } = rig;
  const eye = (
    f: EyeFace,
    shape: ExpressionShape,
    mirrored = false,
  ): DrawNode[] => [
    ...eyeNodes(f, blink, shape, colors),
    ...brow(f, shape, colors.brow ?? colors.line, mirrored),
  ];
  if (view === 'side') {
    const shape = blendShape(rig.face, face.expression);
    return [
      ...mouthNodes(rig.face.mouth, shape, face.open, false, colors),
      ...eye(rig.face, shape),
    ];
  }
  const { eyes, mouth } = rig.faceFront;
  const own = (f: EyeFace): EyeFace =>
    f.expressions || !rig.face.expressions
      ? f
      : { ...f, expressions: rig.face.expressions };
  const [left, right] = [own(eyes[0]), own(eyes[1])];
  const leftShape = blendShape(left, face.expression);
  const rightShape = blendShape(right, face.expression);
  return [
    ...mouthNodes(mouth, leftShape, face.open, true, colors),
    ...eye(left, leftShape),
    // The nose is to the left of this eye, so the slants go the other way.
    ...eye(
      right,
      {
        ...rightShape,
        browTilt: -rightShape.browTilt,
        lidTilt: -rightShape.lidTilt,
      },
      true,
    ),
  ];
}

/** How far the corners move apart at `width` 1, against the width of the mouth. */
const WIDEN = 0.3;
/** How far the middle of the line bends down when the corners move up. */
const SMILE_BEND = 0.9;

/**
 * The mouth: the line between the lips and the lower lip, or an opening with
 * the teeth and the tongue. In the front view both corners move, and in the
 * side view only the back one, because the front one is at the lips.
 */
function mouthNodes(
  m: JointedMouth,
  shape: ExpressionShape,
  talk: number,
  front: boolean,
  colors: JointedRig['colors'],
): DrawNode[] {
  const span = m.front.x - m.back.x;
  const lift = (m.smile ?? span / 5) * shape.smile;
  const wide = span * WIDEN * shape.width * (front ? 0.5 : 1);
  const a = { x: m.back.x - wide, y: m.back.y - lift };
  const b = front ? { x: m.front.x + wide, y: m.front.y - lift } : m.front;
  const c = {
    x: m.control.x - (front ? 0 : wide / 2),
    y: m.control.y + lift * SMILE_BEND,
  };
  const open = mouthOpen(shape.open, talk);
  const drop =
    open > MOUTH_OPENS ? mouthDrop(m.openDepth * 0.12, open, m.openDepth) : 0;
  const at = (p: Pt) => `${fmt(p.x)} ${fmt(p.y)}`;
  const upper = `M${at(a)}Q${at(c)} ${at(b)}`;
  // The control point of a curve moves twice as far as its middle.
  const back = (down: number) =>
    `Q${at({ x: c.x, y: c.y + 2 * down })} ${at(a)}Z`;
  const line = {
    type: 'path',
    stroke: colors.line,
    strokeWidth: m.lineWidth,
    lineCap: 'round',
    lineJoin: 'round',
  } as const;
  const nodes: DrawNode[] = [];
  if (m.lip) {
    nodes.push({
      type: 'path',
      d: `${upper}${back(drop + m.lip)}`,
      fill: colors.lip,
    });
  }
  if (drop > 0) {
    const inside = `${upper}${back(drop)}`;
    nodes.push(
      { type: 'path', d: inside, fill: colors.mouth },
      {
        type: 'group',
        clip: { type: 'path', d: inside },
        children: [
          {
            type: 'ellipse',
            cx: (a.x + b.x) / 2 - (front ? 0 : 0.08 * span),
            cy: (a.y + b.y) / 4 + c.y / 2 + drop,
            rx: 0.3 * (b.x - a.x),
            ry: 0.45 * drop,
            fill: colors.tongue,
          },
          {
            type: 'path',
            d: `${upper}${back(Math.min(0.3 * drop, 0.14 * span))}`,
            fill: colors.teeth,
          },
        ],
      },
      { ...line, d: inside },
    );
  } else {
    nodes.push({ ...line, d: upper });
  }
  return nodes;
}
