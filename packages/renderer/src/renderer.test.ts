import {
  type BirdRig,
  type CutoutRig,
  type DrawnEye,
  EXPRESSION_KINDS,
  type EyeFace,
  type Face,
  type PropRig,
  type RabbitRig,
  type Rig,
} from '@toonhouse/model';
import { describe, expect, it } from 'vitest';

import testTree from '../../../assets/fixtures/props/test-tree/rig.json';
import boy from '../../../assets/packs/sunny/characters/blond-boy/rig.json';
import bunny from '../../../assets/packs/sunny/characters/bunny/rig.json';
import chicken from '../../../assets/packs/sunny/characters/hen/rig.json';
import wizardRig from '../../../assets/packs/sunny/characters/wizard/rig.json';
import { legJoint } from './bird.ts';
import {
  BIRD_WALK_SPEED,
  clipOf,
  RABBIT_HOP_SPEED,
  restClip,
  WALK_SPEED,
} from './clips/index.ts';
import { type DrawNode, drawRig } from './draw.ts';
import {
  browOf,
  drawnEyeOf,
  expressionShape,
  eyeBase,
  eyeBoxOf,
} from './expression.ts';
import {
  brow,
  EYE_LIMIT,
  eyeNodes,
  lids,
  lidState,
  lipPoints,
  lowerLip,
  MAX_MOUTH_OPEN,
  MOUTH_OPENS,
  mouthDrop,
  mouthOpen,
  pupilTransform,
  REST_MOUTH,
  taperedCurve,
} from './face.ts';
import { RESTING_FACE } from './faces.ts';
import { rotate, sub, twoBoneJoint } from './math.ts';
import { defaultDrawOrder, drawOrder } from './order.ts';
import { clearOfGround } from './rabbit.ts';
import { partTint, shadeTint } from './tint.ts';

const rig = boy as CutoutRig;
const bird = chicken as BirdRig;
const rabbit = bunny as RabbitRig;
const wizard = wizardRig as CutoutRig;
/**
 * The wizard without the layers of its feet and its own draw order, to test
 * the default order of a rig with a long robe.
 */
const robed: CutoutRig = (() => {
  const r = {
    ...wizard,
    parts: { ...wizard.parts, foot: { ...wizard.parts.foot } },
  };
  delete r.drawOrder;
  delete r.parts.foot.layers;
  return r;
})();
const tree = testTree as PropRig;

/** An ellipse as closed SVG path data. */
const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;

/** A drawn eye that fills the eye box of a face, with a pupil at its front. */
function eyeDrawing(face: EyeFace): DrawnEye {
  const { cx, cy, rx, ry } = face.eye;
  return {
    shape: ellipse(cx, cy, rx * 0.8, ry * 0.8),
    pupil: ellipse(cx + rx * 0.3, cy, rx * 0.3, ry * 0.4),
    pupilAt: { x: cx + rx * 0.3, y: cy },
    lines: [
      { d: `M${cx - rx} ${cy}Q${cx} ${cy - ry} ${cx + rx} ${cy}`, width: 3 },
    ],
  };
}

/** A rig with a test eye that fills the eye box. */
function drawnRig<R extends CutoutRig | BirdRig | RabbitRig>(r: R): R {
  return {
    ...r,
    colors: { ...r.colors, eye: '#f7f7f5', pupil: '#0a0704' },
    face: { ...r.face, eyeDrawing: eyeDrawing(r.face) },
  } as R;
}

const drawnBoy: CutoutRig = (() => {
  const r = drawnRig(boy as CutoutRig);
  return {
    ...r,
    face: {
      ...r.face,
      mouth: { ...r.face.mouth, lineWidth: { back: 2, front: 5 } },
    },
  };
})();
/** The bunny without its own draw order, to test the default order of a rabbit. */
const plainRabbit: RabbitRig = (() => {
  const r = { ...rabbit };
  delete r.drawOrder;
  return r;
})();

function parts(node: DrawNode): string[] {
  if (node.type === 'part') return [node.part];
  if (node.type === 'group') return node.children.flatMap(parts);
  return [];
}

describe.each([
  ['cutout', clipOf('cutout', 'walk'), WALK_SPEED],
  ['bird', clipOf('bird', 'walk'), BIRD_WALK_SPEED],
] as const)('%s walk', (_, walk, speed) => {
  it('keeps a planted foot still against the ground', () => {
    // When the near foot is on the ground, its position plus the distance
    // travelled stays the same.
    let planted: number[] = [];
    for (let t = 0; t < walk.duration; t += 1 / 120) {
      const f = walk.frameAt(t);
      if (f.pose.footNear.y === 0) planted.push(f.pose.footNear.x + f.travel);
      else if (planted.length > 0) {
        const spread = Math.max(...planted) - Math.min(...planted);
        expect(spread).toBeLessThan(0.5);
        planted = [];
      }
    }
  });

  it('moves at the walking speed', () => {
    expect(walk.frameAt(1).travel).toBeCloseTo(speed, 6);
  });
});

describe('faces', () => {
  const rigs: [string, Rig][] = [
    ['cutout', wizard],
    ['bird', bird],
    ['rabbit', rabbit],
    ['drawn cutout', drawnBoy],
    ['drawn bird', drawnRig(bird)],
    ['drawn rabbit', drawnRig(rabbit)],
  ];

  it('shuts the eye at a blink under every expression', () => {
    for (const kind of EXPRESSION_KINDS) {
      const state = lidState(1, expressionShape(wizard.face, kind));
      expect(state.upper).toBe(1);
      expect(state.lower).toBe(1);
      expect(Math.abs(state.tilt)).toBe(0);
      const { upper, lower } = lids(wizard.face, state);
      expect(upper).toBe(wizard.face.shutY);
      expect(lower).toBe(wizard.face.shutY);
    }
  });

  it('draws the same for the same face, with finite numbers', () => {
    for (const [, r] of rigs) {
      for (const blink of [0, 0.5, 1]) {
        const frame = { ...restClip(r.kind).frameAt(0.3), blink };
        for (const kind of EXPRESSION_KINDS) {
          for (const strength of [0.5, 1]) {
            for (const open of [0, 0.5, 1]) {
              const face = {
                talking: open > 0,
                open,
                expression: { [kind]: strength, neutral: 1 - strength },
              };
              const draw = () => drawRig(r, frame, { facing: 1, face });
              expect(draw()).toEqual(draw());
              expect(JSON.stringify(draw())).not.toContain('NaN');
            }
          }
        }
      }
    }
  });

  it('draws no brow on a head with brows of its own', () => {
    for (const [, r] of [
      ['boy', drawnBoy],
      ['bird', bird],
      ['rabbit', { ...rabbit, face: { ...rabbit.face, brow: {} } }],
    ] as const) {
      const own = { ...r, face: { ...r.face, brow: false } } as Rig;
      const frame = restClip(r.kind).frameAt(0);
      for (const kind of EXPRESSION_KINDS) {
        const face = { ...RESTING_FACE, expression: { [kind]: 1 } };
        const shape = expressionShape(r.face, kind);
        const d = (brow(r.face, shape, 'red')[0] as { d: string }).d;
        const drawn = (rig: Rig) =>
          JSON.stringify(drawRig(rig, frame, { facing: 1, face }));
        expect(drawn(r)).toContain(JSON.stringify(d));
        expect(brow({ ...r.face, brow: false }, shape, 'red')).toEqual([]);
        expect(drawn(own)).not.toContain(JSON.stringify(d));
      }
    }
  });

  describe('a bushy brow', () => {
    const SIZE = { length: 100, arch: 10, width: 20, raise: 30, tilt: 20 };
    const faceWith = (b: object): EyeFace => ({
      ...rig.face,
      brow: { at: { x: 0, y: 0 }, angle: 0, ...SIZE, ...b },
    });
    const draw = (
      b: object,
      shape: { browRaise?: number; browTilt?: number } = {},
      mirrored = false,
    ) =>
      brow(
        faceWith(b),
        { browRaise: 0, browTilt: 0, ...shape },
        'red',
        mirrored,
      )[0] as { d: string; fill?: string; stroke?: string };
    /** The points of the path, in order. */
    const points = (d: string) =>
      [...d.matchAll(/(-?[\d.e-]+) (-?[\d.e-]+)/g)].map((m) => ({
        x: Number(m[1]),
        y: Number(m[2]),
      }));
    const expectSame = (
      a: { x: number; y: number }[],
      b: { x: number; y: number }[],
    ) => {
      expect(a.length).toBe(b.length);
      a.forEach((p, i) => {
        expect(Math.abs(p.x - b[i]!.x)).toBeLessThan(0.03);
        expect(Math.abs(p.y - b[i]!.y)).toBeLessThan(0.03);
      });
    };

    it('is the plain stroke without bushiness', () => {
      const plain = draw({});
      expect(plain).toEqual({
        type: 'path',
        d: 'M-50 0Q0 -20 50 0',
        stroke: 'red',
        strokeWidth: 20,
        lineCap: 'round',
      });
      expect(draw({ bushy: 0 })).toEqual(plain);
      expect(draw({ bushy: 0 }, {}, true)).toEqual(plain);
    });

    it('is a filled shape in the color of the brow', () => {
      const node = draw({ bushy: 0.5 });
      expect(node.fill).toBe('red');
      expect(node.stroke).toBeUndefined();
      expect(draw({ bushy: 0.5 })).toEqual(node);
      expect(draw({ bushy: 3 })).toEqual(draw({ bushy: 1 }));
    });

    it('is taller and reaches further out the bushier it is', () => {
      const box = (bushy: number) => {
        const pts = points(draw({ bushy }).d);
        return {
          top: Math.min(...pts.map((p) => p.y)),
          outer: Math.min(...pts.map((p) => p.x)),
        };
      };
      const [low, high] = [box(0.3), box(1)];
      expect(high.top).toBeLessThan(low.top);
      expect(high.outer).toBeLessThan(low.outer);
    });

    it('is the mirror image on the other eye', () => {
      const left = points(draw({ bushy: 0.6, angle: -8 }).d);
      const right = points(draw({ bushy: 0.6, angle: 8 }, {}, true).d);
      expectSame(
        right,
        left.map((p) => ({ x: -p.x, y: p.y })),
      );
    });

    it('moves and turns with the expression', () => {
      const rest = points(draw({ bushy: 0.6 }).d);
      expectSame(
        points(draw({ bushy: 0.6 }, { browRaise: 1 }).d),
        rest.map((p) => ({ x: p.x, y: p.y - SIZE.raise })),
      );
      expectSame(
        points(draw({ bushy: 0.6 }, { browTilt: 1 }).d),
        rest.map((p) => rotate(p, (SIZE.tilt * Math.PI) / 180)),
      );
    });
  });

  it('opens the beak of the hen for a surprise and keeps the squawk', () => {
    const frame = clipOf('bird', 'idle').frameAt(0);
    const beak = (face: Face, f = frame) =>
      JSON.stringify(drawRig(bird, f, { facing: 1, face })).includes(
        bird.colors.mouth,
      );
    expect(beak(RESTING_FACE)).toBe(false);
    expect(beak({ ...RESTING_FACE, expression: { surprised: 1 } })).toBe(true);
    const flap = clipOf('bird', 'flap').frameAt(1);
    expect(flap.pose.beakOpen).toBeGreaterThan(0.5);
    expect(beak(RESTING_FACE, flap)).toBe(true);
  });
});

describe('drawn faces', () => {
  const face = drawnBoy.face;
  const eye = drawnEyeOf(face)!;
  const colors = drawnBoy.colors;
  type Group = Extract<DrawNode, { type: 'group' }>;
  /** The groups and the shapes of the eye nodes, by depth first. */
  const all = (nodes: DrawNode[]): DrawNode[] =>
    nodes.flatMap((n) => [n, ...(n.type === 'group' ? all(n.children) : [])]);

  it('shuts the eye at a blink at any eye size', () => {
    for (const kind of EXPRESSION_KINDS) {
      for (const eyeOpen of [-EYE_LIMIT, -1, 1, EYE_LIMIT]) {
        const shape = { ...expressionShape(face, kind), eyeOpen };
        const [outer] = eyeNodes(face, 1, shape, colors) as Group[];
        // The lids are the last child of the scaled eye, clipped to the box.
        const lidGroup = outer!.children.at(-1) as Group;
        expect(lidGroup.clip).toEqual({ type: 'ellipse', ...face.eye });
        const lower = lidGroup.children.find((n) => n.type === 'rect');
        // The lower lid reaches a little under the upper one.
        expect((lower as { y: number }).y).toBeLessThanOrEqual(face.shutY);
        expect((lower as { y: number }).y).toBeGreaterThan(face.shutY - 1);
        const upper = lidGroup.children[0] as { d: string };
        expect(upper.d).toContain(`V${face.shutY}L`);
      }
    }
  });

  it('clips the pupil to the eye and moves it at most by twice the reach', () => {
    for (const look of [-3, -2, -1, 0, 0.5, 1, 2, 3]) {
      const shape = {
        ...expressionShape(face, 'neutral'),
        lookX: look,
        lookY: -look,
        pupilSize: look,
      };
      const nodes = all(eyeNodes(face, 0, shape, colors));
      const clipped = nodes.find(
        (n): n is Group => n.type === 'group' && n.clip !== undefined,
      )!;
      expect(clipped.clip).toEqual({ type: 'path', d: eye.shape });
      const pupil = clipped.children[0] as Group;
      expect(pupil.children[0]).toMatchObject({ d: eye.pupil });
      const [s, , , , e, f] = pupil.transform!;
      // The middle of the pupil stays where it was, apart from the look.
      const dx = e + eye.pupilAt.x * s - eye.pupilAt.x;
      const dy = f + eye.pupilAt.y * s - eye.pupilAt.y;
      expect(Math.abs(dx)).toBeLessThanOrEqual(EYE_LIMIT * eye.reach.x + 1e-9);
      expect(Math.abs(dy)).toBeLessThanOrEqual(EYE_LIMIT * eye.reach.y + 1e-9);
      expect(s).toBeGreaterThan(0);
    }
  });

  it('moves and sizes the whole eye with its lids from the base of the eye', () => {
    const based = {
      ...face,
      brow: {},
      eyeDrawing: {
        ...face.eyeDrawing,
        offset: { x: 4, y: -2 },
        scale: { x: 1.5, y: 1.25 },
      },
    };
    const { cx, cy, rx, ry } = face.eye;
    expect(eyeBoxOf(based)).toEqual({
      cx: cx + 4,
      cy: cy - 2,
      rx: rx * 1.5,
      ry: ry * 1.25,
    });
    // The middle of the box moves by the offset, and a point on its edge
    // moves out with the size.
    const m = eyeBase(based);
    const at = (x: number, y: number) => ({
      x: m[0] * x + m[2] * y + m[4],
      y: m[1] * x + m[3] * y + m[5],
    });
    expect(at(cx, cy)).toEqual({ x: cx + 4, y: cy - 2 });
    expect(at(cx + rx, cy)).toEqual({ x: cx + 4 + rx * 1.5, y: cy - 2 });
    // The eye and the lids are in one group with the base transform.
    const shape = expressionShape(based, 'neutral');
    const [group] = eyeNodes(based, 1, shape, colors);
    expect((group as Group).transform).toEqual(m);
    // The default brow follows the box.
    expect(browOf(based).at).toEqual({
      x: cx + 4,
      y: cy - 2 - ry * 1.25 * 1.55,
    });
    // No base fields, or the defaults written out, change nothing.
    const plain = { ...face, eyeDrawing: { ...face.eyeDrawing } };
    const written = {
      ...face,
      eyeDrawing: {
        ...face.eyeDrawing,
        offset: { x: 0, y: 0 },
        scale: { x: 1, y: 1 },
        pupilScale: 1,
        pupilOffset: { x: 0, y: 0 },
      },
    };
    for (const kind of EXPRESSION_KINDS) {
      const sh = expressionShape(face, kind);
      expect(eyeNodes(written, 0.5, sh, colors)).toEqual(
        eyeNodes(plain, 0.5, sh, colors),
      );
    }
  });

  it('widens the lines of the eye by the line scale', () => {
    const shape = expressionShape(face, 'neutral');
    const widths = (lineScale: number) =>
      all(
        eyeNodes(
          { ...face, eyeDrawing: { ...face.eyeDrawing, lineScale } },
          0,
          shape,
          colors,
        ),
      ).flatMap((n) =>
        n.type === 'path' && n.stroke === colors.line && n.strokeWidth
          ? [n.strokeWidth]
          : [],
      );
    expect(widths(1)).toEqual(face.eyeDrawing.lines.map((l) => l.width));
    expect(widths(2)).toEqual(face.eyeDrawing.lines.map((l) => l.width * 2));
  });

  it('sizes and moves the pupil from the base of the eye', () => {
    const based = drawnEyeOf({
      ...face,
      eyeDrawing: {
        ...face.eyeDrawing,
        pupilScale: 1.5,
        pupilOffset: { x: -3, y: 2 },
      },
    });
    const m = pupilTransform(based, expressionShape(face, 'neutral'));
    const { x, y } = based.pupilAt;
    expect(m[0]).toBe(1.5);
    expect(m[0] * x + m[4]).toBeCloseTo(x - 3, 9);
    expect(m[3] * y + m[5]).toBeCloseTo(y + 2, 9);
  });

  it('draws the mouth at rest', () => {
    const frame = clipOf('cutout', 'idle').frameAt(0);
    const lip = lipPoints(face.mouth, REST_MOUTH);
    const line = taperedCurve(lip.back, lip.control, lip.front, 2, 5);
    for (const talking of [false, true]) {
      const node = drawRig(drawnBoy, frame, {
        facing: 1,
        face: { ...RESTING_FACE, talking, open: talking ? 0.6 : 0 },
      }).node;
      if (!talking) expect(JSON.stringify(node)).toContain(line);
    }
  });

  it('draws the whole smile of a rabbit at rest', () => {
    const frame = clipOf('rabbit', 'idle').frameAt(0);
    const node = drawRig(rabbit, frame, { facing: 1 }).node;
    const { back, control, front } = lipPoints(rabbit.face.mouth, REST_MOUTH);
    const lip = `M${back.x} ${back.y}Q${control.x} ${control.y} ${front.x} ${front.y}`;
    expect(JSON.stringify(node)).toContain(lip);
  });

  it('opens the mouth smoothly from the lip line', () => {
    // Just after the mouth opens, the middle of the lower lip is within half
    // a pixel of the upper one, well inside the lip line. A quadratic curve
    // reaches halfway to its control point.
    const state = { ...REST_MOUTH, open: MOUTH_OPENS + 1e-4 };
    const lower = /Q([\d.]+) ([\d.]+)/.exec(lowerLip(face, state))!;
    const upper = lipPoints(face.mouth, state).control;
    expect((Number(lower[2]) - upper.y) / 2).toBeLessThan(0.5);
    // And it moves down a little at a time as the mouth opens.
    const depth = face.mouth.openDepth;
    for (let open = 0; open < 1; open += 0.001) {
      const step =
        mouthDrop(6, open + 0.001, depth) - mouthDrop(6, open, depth);
      expect(step).toBeGreaterThanOrEqual(0);
      expect(step).toBeLessThan(0.2);
    }
  });

  it('keeps a tapered line finite when the control point is on an end', () => {
    const p = { x: 10, y: 10 };
    for (const d of [
      taperedCurve(p, p, { x: 40, y: 12 }, 2, 5),
      taperedCurve(p, { x: 40, y: 12 }, { x: 40, y: 12 }, 2, 5),
      taperedCurve(p, p, p, 0, 5),
    ]) {
      expect(d).not.toContain('NaN');
      expect(d).toMatch(/Z$/);
    }
  });
});

describe('drawRig', () => {
  it('opens the hand for the wave', () => {
    const wave = clipOf('cutout', 'wave');
    expect(
      parts(drawRig(rig, wave.frameAt(0), { facing: 1 }).node),
    ).not.toContain('handOpen');
    expect(
      parts(drawRig(rig, wave.frameAt(1.5), { facing: 1 }).node),
    ).toContain('handOpen');
  });

  it('keeps the fist on the staff in the wave', () => {
    const wave = clipOf('cutout', 'wave');
    const drawn = parts(drawRig(wizard, wave.frameAt(1.5), { facing: 1 }).node);
    expect(drawn).toContain('staff');
    expect(drawn).not.toContain('handOpen');
    expect(
      parts(drawRig(rig, wave.frameAt(1.5), { facing: 1 }).node),
    ).not.toContain('staff');
  });

  it('draws the feet behind a long robe', () => {
    const frame = clipOf('cutout', 'idle').frameAt(0);
    const order = (r: CutoutRig) =>
      parts(drawRig(r, frame, { facing: 1 }).node);
    const robe = order(robed);
    expect(robe.lastIndexOf('foot')).toBeLessThan(robe.indexOf('torso'));
    const shorts = order(rig);
    expect(shorts.lastIndexOf('foot')).toBeGreaterThan(shorts.indexOf('torso'));
  });

  it('mirrors the rig outline when facing left', () => {
    const frame = clipOf('cutout', 'idle').frameAt(0);
    const right = drawRig(rig, frame, { facing: 1 }).rigOutline.pivots;
    const left = drawRig(rig, frame, { facing: -1 }).rigOutline.pivots;
    right.forEach((j, i) => {
      expect(left[i]!.at.x).toBeCloseTo(-j.at.x, 6);
      expect(left[i]!.at.y).toBeCloseTo(j.at.y, 6);
    });
  });
});

describe('motion settings', () => {
  // The boy without the motion settings of his rig file.
  const plain: CutoutRig = { ...rig };
  delete plain.motion;
  const frame = clipOf('cutout', 'walk').frameAt(0.2);
  const pivotsOf = (r: CutoutRig) =>
    Object.fromEntries(
      drawRig(r, frame, { facing: 1 }).rigOutline.pivots.map((j) => [
        j.name,
        j.at,
      ]),
    );
  const base = pivotsOf(plain);

  it('changes nothing with the defaults', () => {
    expect(pivotsOf({ ...plain, motion: {} })).toEqual(base);
    expect(
      pivotsOf({ ...plain, scales: { ...plain.scales, torso: 1 } }),
    ).toEqual(base);
  });

  it('lowers the hips but keeps the feet', () => {
    const j = pivotsOf({ ...plain, motion: { hipHeight: 236 } });
    expect(j.hip!.y).toBeCloseTo(base.hip!.y + 10, 6);
    expect(j.ankleNear).toEqual(base.ankleNear);
  });

  it('moves the feet against the hips', () => {
    const j = pivotsOf({ ...plain, motion: { feetOffset: -12 } });
    expect(j.ankleNear!.x).toBeCloseTo(base.ankleNear!.x - 12, 6);
    expect(j.hip).toEqual(base.hip);
  });

  it('moves the whole character up', () => {
    const j = pivotsOf({ ...plain, motion: { groundOffset: 5 } });
    for (const [name, at] of Object.entries(base)) {
      expect(j[name]!.x).toBeCloseTo(at.x, 6);
      expect(j[name]!.y).toBeCloseTo(at.y - 5, 6);
    }
  });

  it('scales the open hand on its own', () => {
    const wave = clipOf('cutout', 'wave').frameAt(1.5);
    const handScale = (r: CutoutRig) => {
      const find = (n: DrawNode): DrawNode | undefined =>
        n.type === 'part' && n.part === 'handOpen'
          ? n
          : n.type === 'group'
            ? n.children.map(find).find(Boolean)
            : undefined;
      const hand = find(drawRig(r, wave, { facing: 1 }).node);
      if (hand?.type !== 'part') throw new Error('no open hand');
      return Math.hypot(hand.transform[0], hand.transform[1]);
    };
    expect(handScale(plain)).toBeCloseTo(plain.scales.hand, 6);
    expect(
      handScale({ ...plain, scales: { ...plain.scales, handOpen: 0.4 } }),
    ).toBeCloseTo(0.4, 6);
  });

  it('scales the torso and its pivot points around the hips', () => {
    const j = pivotsOf({ ...plain, scales: { ...plain.scales, torso: 0.5 } });
    expect(j.hip).toEqual(base.hip);
    expect(j.neck!.x - j.hip!.x).toBeCloseTo(
      (base.neck!.x - base.hip!.x) / 2,
      6,
    );
    expect(j.neck!.y - j.hip!.y).toBeCloseTo(
      (base.neck!.y - base.hip!.y) / 2,
      6,
    );
  });
});

describe('bird', () => {
  it('opens the wings for the flap', () => {
    const flap = clipOf('bird', 'flap');
    expect(
      parts(drawRig(bird, flap.frameAt(0), { facing: 1 }).node),
    ).not.toContain('wingOpen');
    expect(parts(drawRig(bird, flap.frameAt(1), { facing: 1 }).node)).toContain(
      'wingOpen',
    );
  });

  it('bends the leg backwards and keeps the bone lengths', () => {
    const hip = { x: 0, y: 0 };
    const ankle = { x: 10, y: 90 };
    const knee = legJoint(hip, ankle, 55, 55);
    expect(Math.hypot(knee.x - hip.x, knee.y - hip.y)).toBeCloseTo(55, 6);
    expect(Math.hypot(ankle.x - knee.x, ankle.y - knee.y)).toBeCloseTo(55, 6);
    // Behind the line from the hip to the ankle.
    const cross = ankle.x * knee.y - ankle.y * knee.x;
    expect(cross).toBeGreaterThan(0);
  });

  it('paints the thighs in the thigh color if the rig has one', () => {
    const idle = clipOf('bird', 'idle').frameAt(0);
    const strokes = (r: BirdRig) =>
      JSON.stringify(drawRig(r, idle, { facing: 1 }).node);
    expect(strokes(bird)).not.toContain('#123456');
    expect(
      strokes({ ...bird, colors: { ...bird.colors, thigh: '#123456' } }),
    ).toContain('"stroke":"#123456"');
  });

  it('draws a neck only if the rig has one, in the neck color', () => {
    const idle = clipOf('bird', 'idle').frameAt(0);
    const strokes = (r: BirdRig) =>
      JSON.stringify(drawRig(r, idle, { facing: 1 }).node);
    const colors = { ...bird.colors, neck: '#123456' };
    const neckless = { ...bird, colors };
    delete neckless.neck;
    expect(strokes(neckless)).not.toContain('#123456');
    expect(strokes({ ...bird, colors, neck: { width: 70 } })).toContain(
      '"stroke":"#123456"',
    );
  });

  it('refuses a clip of another kind', () => {
    expect(() =>
      drawRig(bird, clipOf('cutout', 'idle').frameAt(0), {
        facing: 1,
      }),
    ).toThrow();
  });
});

describe('rabbit', () => {
  const hop = clipOf('rabbit', 'hop');

  /**
   * The positions plus the distance travelled, in each run of frames where
   * `planted` holds. Each run must stay in one place.
   */
  function plantedSpreads(
    planted: (f: ReturnType<typeof hop.frameAt>) => number | undefined,
  ) {
    const spreads: number[] = [];
    let run: number[] = [];
    for (let t = 0; t < hop.duration; t += 1 / 120) {
      const x = planted(hop.frameAt(t));
      if (x !== undefined) run.push(x);
      else if (run.length > 0) {
        spreads.push(Math.max(...run) - Math.min(...run));
        run = [];
      }
    }
    return spreads;
  }

  it('keeps a planted front paw still against the ground', () => {
    const spreads = plantedSpreads((f) =>
      f.pose.pawNear.y === 0 ? f.pose.pawNear.x + f.travel : undefined,
    );
    expect(spreads.length).toBeGreaterThan(0);
    for (const s of spreads) expect(s).toBeLessThan(0.5);
  });

  it('keeps a flat hind foot still against the ground', () => {
    const spreads = plantedSpreads((f) =>
      f.pose.footNear.y === 0 && f.pose.footNearAngle === 0
        ? f.pose.footNear.x + f.travel
        : undefined,
    );
    expect(spreads.length).toBeGreaterThan(0);
    for (const s of spreads) expect(s).toBeLessThan(0.5);
  });

  it('hops at the hopping speed on average', () => {
    expect(hop.frameAt(hop.duration).travel / hop.duration).toBeCloseTo(
      RABBIT_HOP_SPEED,
      6,
    );
  });

  it('bends the knee of a hind leg forwards', () => {
    const knee = twoBoneJoint({ x: 0, y: 0 }, { x: 10, y: 90 }, 68, 72, -1);
    expect(Math.hypot(knee.x, knee.y)).toBeCloseTo(68, 6);
    // In front of the line from the hip to the heel.
    expect(10 * knee.y - 90 * knee.x).toBeLessThan(0);
  });

  it('lifts the body so that its ground points stay above the ground', () => {
    const lookout = clipOf('rabbit', 'lookout');
    const frame = lookout.frameAt(2);
    // A point far back at the bottom of the body, which goes down when the
    // body tips back to sit up.
    const tail = { x: rabbit.parts.body.pivot.x - 150, y: 260 };
    const withTail: RabbitRig = { ...rabbit, groundPoints: [tail] };
    const hip = (r: RabbitRig) =>
      drawRig(r, frame, { facing: 1 }).rigOutline.pivots.find(
        (j) => j.name === 'hip',
      )!.at;
    const lifted = clearOfGround(withTail, frame.pose);
    const p = rotate(sub(tail, rabbit.parts.body.pivot), lifted.bodyAngle);
    expect(lifted.hip.y + p.y).toBeCloseTo(0, 6);
    expect(hip(withTail).y).toBeLessThan(hip(rabbit).y);
    // Standing points that are already above the ground change nothing.
    const sitting = clipOf('rabbit', 'idle').frameAt(0);
    expect(clearOfGround(withTail, sitting.pose)).toBe(sitting.pose);
  });

  it('opens the mouth to talk', () => {
    const frame = clipOf('rabbit', 'idle').frameAt(0);
    const paths = (open: number) =>
      JSON.stringify(
        drawRig(rabbit, frame, {
          facing: 1,
          face: { ...RESTING_FACE, talking: true, open },
        }),
      );
    expect(paths(0)).not.toContain(rabbit.colors.teeth);
    expect(paths(0.8)).toContain(rabbit.colors.teeth);
  });
});

describe('draw order', () => {
  const idle = clipOf('cutout', 'idle').frameAt(0);
  const ids = (r: Rig) => drawOrder(r).map((e) => e.id);
  /** The parts and layers in the order they are drawn, as `part.layer`. */
  function layers(node: DrawNode): string[] {
    if (node.type === 'part') {
      return [node.layer ? `${node.part}.${node.layer}` : node.part];
    }
    if (node.type === 'group') return node.children.flatMap(layers);
    return [];
  }
  /** The boy with back hair and front hair on the head. */
  const withHair = (order?: string[]): CutoutRig => ({
    ...rig,
    parts: {
      ...rig.parts,
      head: {
        ...rig.parts.head,
        layers: [
          { id: 'backHair', svg: 'head-back-hair.svg' },
          { id: 'frontHair', svg: 'head-front-hair.svg' },
        ],
      },
    },
    ...(order ? { drawOrder: order } : {}),
  });

  it('has a default order for each rig kind', () => {
    expect(ids(rig)).toEqual([
      'armFar',
      'handFar',
      'legFar',
      'footFar',
      'legNear',
      'torso',
      'footNear',
      'head',
      'armNear',
      'handNear',
    ]);
    expect(ids(robed)).toEqual([
      'armFar',
      'handFar',
      'legFar',
      'footFar',
      'legNear',
      'footNear',
      'torso',
      'head',
      'staff',
      'armNear',
      'handNear',
    ]);
    expect(ids(bird)).toEqual([
      'wingFar',
      'legFar',
      'footFar',
      'legNear',
      'footNear',
      'neck',
      'body',
      'head',
      'wingNear',
    ]);
    expect(ids(plainRabbit)).toEqual([
      'hindLegFar',
      'footFar',
      'frontLegFar',
      'pawFar',
      'earFar',
      'earNear',
      'hindLegNear',
      'body',
      'footNear',
      'head',
      'frontLegNear',
      'pawNear',
    ]);
  });

  it('draws the far side in the far shade', () => {
    const node = drawRig(rig, idle, { facing: 1 }).node;
    const tints = (n: DrawNode): (string | undefined)[] =>
      n.type === 'part'
        ? [n.tint]
        : n.type === 'group'
          ? n.children.flatMap(tints)
          : [];
    const shade = partTint(shadeTint(rig.farShade));
    expect(tints(node)).toEqual([
      shade,
      shade,
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect(layers(node)).toEqual([
      'hand',
      'foot',
      'torso',
      'foot',
      'head',
      'hand',
    ]);
  });

  it('draws the same with the default order written out', () => {
    const plainTree: PropRig = { ...tree };
    delete plainTree.drawOrder;
    for (const r of [rig, robed, bird, plainRabbit, plainTree]) {
      const clip = restClip(r.kind);
      const frame = clip.frameAt(0.4);
      const explicit = {
        ...r,
        drawOrder: defaultDrawOrder(r).map((e) => e.id),
      } as Rig;
      expect(drawRig(explicit, frame, { facing: 1 })).toEqual(
        drawRig(r, frame, { facing: 1 }),
      );
    }
  });

  it('puts the layers of a part after its main layer by default', () => {
    expect(ids(withHair())).toContain('head.backHair');
    expect(layers(drawRig(withHair(), idle, { facing: 1 }).node)).toEqual([
      'hand',
      'foot',
      'torso',
      'foot',
      'head',
      'head.backHair',
      'head.frontHair',
      'hand',
    ]);
  });

  it('draws the front hair over the near hand and the back hair behind the torso', () => {
    const order = defaultDrawOrder(rig)
      .map((e) => e.id)
      .filter((id) => id !== 'torso');
    const hair = withHair([
      'head.backHair',
      'torso',
      ...order,
      'head.frontHair',
    ]);
    const drawn = layers(drawRig(hair, idle, { facing: 1 }).node);
    expect(drawn.indexOf('head.backHair')).toBeLessThan(drawn.indexOf('torso'));
    expect(drawn.at(-1)).toBe('head.frontHair');
    expect(drawn.at(-2)).toBe('hand');
  });

  it('moves the layers with the head', () => {
    const transforms: Record<string, unknown> = {};
    const visit = (node: DrawNode, group?: unknown) => {
      if (node.type === 'group') {
        for (const c of node.children) visit(c, node.transform ?? group);
      } else if (node.type === 'part' && node.part === 'head') {
        transforms[node.layer ?? 'main'] = [group, node.transform];
      }
    };
    const order = ['head.frontHair', 'head.backHair'];
    visit(drawRig(withHair(order), idle, { facing: 1 }).node);
    expect(transforms.backHair).toEqual(transforms.main);
    expect(transforms.frontHair).toEqual(transforms.main);
  });

  it('places the entries that the order leaves out, and drops unknown ids', () => {
    const hair = withHair(['head.frontHair', 'nose', ...ids(rig)]);
    expect(ids(hair)).toEqual([
      'head.frontHair',
      ...ids(rig).slice(0, ids(rig).indexOf('head') + 1),
      'head.backHair',
      ...ids(rig).slice(ids(rig).indexOf('head') + 1),
    ]);
  });

  it('can draw the near foot behind the torso without the robe flag', () => {
    const order = ids(rig).filter((id) => id !== 'footNear');
    order.splice(order.indexOf('torso'), 0, 'footNear');
    const drawn = parts(
      drawRig({ ...rig, drawOrder: order }, idle, { facing: 1 }).node,
    );
    expect(drawn.lastIndexOf('foot')).toBeLessThan(drawn.indexOf('torso'));
  });
});

describe('mouthOpen', () => {
  it('lets an expression open the mouth past fully open, up to the limit', () => {
    expect(mouthOpen(1.5, 0)).toBe(1.5);
    expect(mouthOpen(5, 0)).toBe(MAX_MOUTH_OPEN);
    expect(mouthOpen(-1, 0)).toBe(0);
  });

  it('opens the rest of the way when talking, and a wide mouth wider', () => {
    expect(mouthOpen(0.5, 1)).toBe(1);
    expect(mouthOpen(0.5, 0.5)).toBe(0.75);
    expect(mouthOpen(1.5, 0)).toBe(1.5);
    expect(mouthOpen(1.5, 1)).toBeCloseTo(1.85);
    expect(mouthOpen(1.5, 0.5)).toBeGreaterThan(1.5);
  });

  it('opens without a jump as the expression opens the mouth', () => {
    let last = mouthOpen(0, 0.8);
    for (let e = 0.01; e <= 2; e += 0.01) {
      const now = mouthOpen(e, 0.8);
      expect(Math.abs(now - last)).toBeLessThan(0.02);
      last = now;
    }
  });
});
