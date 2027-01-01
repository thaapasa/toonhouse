import type {
  Action,
  Background,
  JointedFrame,
  JointedRig,
  Pt,
  RigPart,
} from '@toonhouse/model';
import { describe, expect, it } from 'vitest';

import dwarf from '../../../assets/packs/fantasy/characters/dwarf/rig.json';
import elf from '../../../assets/packs/fantasy/characters/elf/rig.json';
import explorer from '../../../assets/packs/fantasy/characters/explorer/rig.json';
import halfling from '../../../assets/packs/fantasy/characters/halfling/rig.json';
import knight from '../../../assets/packs/fantasy/characters/knight/rig.json';
import mage from '../../../assets/packs/fantasy/characters/mage/rig.json';
import type { CastActor } from './cast.ts';
import { clipOf, clipsFor } from './clips/index.ts';
import type { DrawNode } from './draw.ts';
import { drawRig } from './draw.ts';
import { RESTING_FACE } from './faces.ts';
import { Bend } from './jointed/bend.ts';
import { blendedPose } from './jointed/blend.ts';
import { bodyOf, solePoint } from './jointed/body.ts';
import { faceNodes } from './jointed/face.ts';
import { motionPose } from './jointed/motions.ts';
import {
  cycleTime,
  highestHip,
  JOINTED_RUN_SPEED,
  JOINTED_WALK_SPEED,
  RUN,
  walkingFoot,
} from './jointed/walk.ts';
import { actorStateAt } from './scene.ts';

const part = (width: number, height: number, pivot: Pt): RigPart => ({
  svg: 'x.svg',
  width,
  height,
  pivot,
});

const eye = {
  eye: { cx: 60, cy: 40, rx: 8, ry: 8 },
  shutY: 42,
  eyeDrawing: {
    shape: 'M52 40L60 32L68 40L60 48Z',
    pupil: 'M58 40L60 38L62 40L60 42Z',
    pupilAt: { x: 60, y: 40 },
    lines: [],
  },
};
const mouth = {
  back: { x: 60, y: 70 },
  front: { x: 80, y: 70 },
  control: { x: 70, y: 74 },
  openDepth: 10,
  lineWidth: 2,
};

/** A person with legs of `leg` rig pixels, with a robe if `robe` is set. */
function person(leg: number, robe = false): JointedRig {
  const { leg: _, ...parts } = {
    head: part(100, 120, { x: 50, y: 110 }),
    headFront: part(100, 120, { x: 50, y: 110 }),
    torso: part(150, 260, { x: 75, y: 240 }),
    arm: part(60, 280, { x: 30, y: 20 }),
    leg: part(70, leg + 20, { x: 35, y: 10 }),
    foot: part(110, 60, { x: 30, y: 12 }),
    hand: part(50, 70, { x: 25, y: 10 }),
    handOpen: part(50, 70, { x: 25, y: 60 }),
  };
  return {
    kind: 'jointed',
    parts: {
      ...parts,
      ...(robe
        ? {
            skirt: part(220, leg + 40, { x: 110, y: 20 }),
            cloak: part(150, 400, { x: 90, y: 20 }),
          }
        : { leg: _ }),
    },
    scales: {},
    torso: {
      neck: { x: 80, y: 20 },
      shoulderNear: { x: 60, y: 50 },
      shoulderFar: { x: 90, y: 50 },
      ...(robe && { cloak: { x: 60, y: 30 } }),
    },
    hips: { waist: { x: 0, y: -30 }, far: { x: 0, y: -7 }, bend: 50 },
    arm: { elbow: { x: 30, y: 140 }, wrist: { x: 30, y: 260 }, bend: 28 },
    leg: robe
      ? { knee: { x: 0, y: leg * 0.47 }, ankle: { x: 0, y: leg }, bend: 40 }
      : {
          knee: { x: 35, y: 10 + leg * 0.47 },
          ankle: { x: 35, y: 10 + leg },
          bend: 40,
        },
    foot: { heel: { x: 12, y: 55 }, ball: { x: 80, y: 55 } },
    hands: { hand: { angle: 0 }, handOpen: { angle: 180 } },
    ...(robe && {
      skirt: {
        back: [
          { x: 50, y: 20 },
          { x: 10, y: leg + 30 },
        ],
        front: [
          { x: 170, y: 20 },
          { x: 210, y: leg + 30 },
        ],
        legRoom: 32,
      },
      hanging: {
        cloak: { from: { x: 90, y: 60 }, to: { x: 80, y: 390 }, hang: 1 },
      },
    }),
    colors: {
      outline: '#000000',
      skin: '#f0b080',
      line: '#000000',
      eye: '#ffffff',
      iris: '#704010',
      pupil: '#000000',
      lid: '#f0b080',
      lip: '#d08050',
      mouth: '#602020',
      tongue: '#d06050',
      teeth: '#ffffff',
    },
    farShade: 0.8,
    shadow: { rx: 80, ry: 11 },
    face: { ...eye, mouth },
    faceFront: { eyes: [eye, eye], mouth },
    turn: {
      side: { at: { x: 60, y: 50 }, rx: 40, ry: 50, slide: -8 },
      front: { at: { x: 50, y: 50 }, rx: 40, ry: 50, slide: 8 },
    },
  };
}

const LEGS = [165, 260, 364];
const FANTASY = {
  dwarf,
  elf,
  explorer,
  halfling,
  knight,
  mage,
} as unknown as Record<string, JointedRig>;

/** The nodes of a drawing in the order they are drawn. */
const flat = (n: DrawNode): DrawNode[] =>
  n.type === 'group' ? n.children.flatMap(flat) : [n];
const partsOf = (rig: JointedRig, frame: JointedFrame) =>
  flat(drawRig(rig, frame, { facing: 1 }).node).flatMap((n) =>
    n.type === 'bent' || n.type === 'part' ? [n.part] : [],
  );
const frameOf = (clip: string, t: number) => {
  const frame = clipOf('jointed', clip as 'idle').frameAt(t);
  if (frame.kind !== 'jointed') throw new Error('Not jointed');
  return frame;
};

describe('a bend', () => {
  const bend = new Bend(0, [{ at: 100, angle: -1, soft: 15 }], -20, 200);

  it('keeps the length and the width of the limb', () => {
    let length = 0;
    for (let v = 0; v < 200; v += 1) {
      const a = bend.at(0, v);
      const b = bend.at(0, v + 1);
      length += Math.hypot(b.x - a.x, b.y - a.y);
      const edge = bend.at(20, v);
      expect(Math.hypot(edge.x - a.x, edge.y - a.y)).toBeCloseTo(20, 6);
    }
    expect(length).toBeCloseTo(200, 0);
  });

  it('is straight before the joint and turned after it', () => {
    expect(bend.angleAt(50)).toBe(0);
    expect(bend.angleAt(150)).toBeCloseTo(-1);
  });
});

describe.each(LEGS)('the walk of a body with legs of %i px', (leg) => {
  const body = bodyOf(person(leg));

  it('does not slide the foot that carries the body', () => {
    const heels: number[] = [];
    const balls: number[] = [];
    for (let i = 0; i <= 60; i++) {
      const phase = (i / 60) * 0.61;
      const foot = walkingFoot(body, phase);
      const travel = phase * cycleTime(body) * JOINTED_WALK_SPEED;
      const on = foot.pitch < 0 ? body.heel : body.ball;
      const p = solePoint(foot.ankle, foot.pitch, on);
      expect(p.y).toBeCloseTo(0, 6);
      (foot.pitch < 0 ? heels : balls).push(p.x + travel);
    }
    for (const xs of [heels, balls])
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(1e-6);
  });

  it('keeps both feet within the reach of the legs, and above the ground', () => {
    const { duration } = clipOf('jointed', 'walk');
    for (let t = 0; t < duration; t += 1 / 60) {
      const pose = motionPose(body, 'walk', t);
      const feet = [pose.footNear, pose.footFar];
      expect(-pose.hip.y).toBeLessThanOrEqual(
        highestHip(
          body,
          pose.hip.x,
          feet.map((f) => f.ankle),
        ) + 0.5,
      );
      for (const f of feet)
        for (const p of [body.heel, body.ball])
          expect(solePoint(f.ankle, f.pitch, p).y).toBeLessThan(0.5);
    }
  });

  it('keeps the tip of the foot above the ground when the heel is up', () => {
    const rig = person(leg);
    const tip = { x: 105, y: 50 };
    const withTip = bodyOf({ ...rig, foot: { ...rig.foot, toe: tip } });
    const lowest = (b: typeof body) =>
      Math.max(
        ...Array.from({ length: 61 }, (_, i) => {
          const f = walkingFoot(b, i / 60);
          return solePoint(f.ankle, f.pitch, withTip.toe!).y;
        }),
      );
    expect(lowest(body)).toBeGreaterThan(1);
    expect(lowest(withTip)).toBeLessThan(0.01);
  });
});

describe.each(LEGS)('the run of a body with legs of %i px', (leg) => {
  const body = bodyOf(person(leg));

  it('does not slide the foot that is on the ground', () => {
    const heels: number[] = [];
    const balls: number[] = [];
    for (let i = 0; i <= 60; i++) {
      const phase = (i / 60) * RUN.stance;
      const foot = walkingFoot(body, phase, RUN);
      const travel = phase * cycleTime(body, RUN) * JOINTED_RUN_SPEED;
      const on = foot.pitch < 0 ? body.heel : body.ball;
      const p = solePoint(foot.ankle, foot.pitch, on);
      expect(p.y).toBeCloseTo(0, 6);
      (foot.pitch < 0 ? heels : balls).push(p.x + travel);
    }
    for (const xs of [heels, balls])
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(1e-6);
  });
});

describe('the new poses of the fantasy characters', () => {
  it.each(Object.entries(FANTASY))(
    'keep the feet of the %s above the ground and within reach',
    (_, rig) => {
      const body = bodyOf(rig);
      for (const clip of ['run', 'jump', 'cheer', 'laugh', 'kneel'] as const) {
        const { duration } = clipOf('jointed', clip);
        for (let t = 0; t < duration; t += 1 / 60) {
          const pose = motionPose(body, clip, t);
          for (const { ankle, pitch } of [pose.footNear, pose.footFar]) {
            const at = `${clip} at ${t.toFixed(2)}`;
            const far = Math.hypot(ankle.x - pose.hip.x, ankle.y - pose.hip.y);
            expect(far, at).toBeLessThan(body.leg);
            for (const p of [body.heel, body.ball])
              expect(solePoint(ankle, pitch, p).y, at).toBeLessThan(0.5);
          }
        }
      }
    },
  );
});

describe('a jump', () => {
  it.each(LEGS)('lifts the hips on legs of %i px after standing', (leg) => {
    const body = bodyOf(person(leg));
    const standing = -motionPose(body, 'idle', 0).hip.y;
    const before = {
      motion: 'idle',
      t: 1,
      speed: 1,
      travel: 0,
      turned: false,
      since: 1,
    } as const;
    const hipAt = (t: number) =>
      -blendedPose(body, {
        motion: 'jump',
        t,
        since: t,
        speed: 1,
        travel: 0,
        before,
      }).hip.y;
    expect(hipAt(0.25)).toBeLessThan(0.9 * standing);
    expect(hipAt(0.66)).toBeGreaterThan(standing + 0.3 * leg);
  });
});

describe('a laugh', () => {
  const mouthOf = (clip: string, t: number) =>
    JSON.stringify(
      flat(drawRig(person(364), frameOf(clip, t), { facing: 1 }).node).filter(
        (n) => n.type === 'path' && n.fill === '#602020',
      ),
    );

  it('opens the mouth with each shake', () => {
    expect(mouthOf('idle', 0.05)).toBe('[]');
    expect(mouthOf('laugh', 0.05)).not.toBe('[]');
    expect(mouthOf('laugh', 0.05)).not.toBe(mouthOf('laugh', 0.15));
  });
});

describe('a jointed drawing', () => {
  it('bends the arms and the legs, and turns the rest as whole pieces', () => {
    const nodes = flat(
      drawRig(person(364), frameOf('idle', 0), { facing: 1 }).node,
    );
    const bent = nodes.flatMap((n) => (n.type === 'bent' ? [n.part] : []));
    expect([...bent].sort()).toEqual(['arm', 'arm', 'leg', 'leg']);
  });

  it('bends the torso only in a bow', () => {
    const torso = (clip: string, t: number) =>
      flat(drawRig(person(364), frameOf(clip, t), { facing: 1 }).node).find(
        (n) => 'part' in n && n.part === 'torso',
      )?.type;
    expect(torso('walk', 0.4)).toBe('part');
    expect(torso('bow', 1.4)).toBe('bent');
  });

  it('draws the skirt and the cloak, and needs no legs under a robe', () => {
    const parts = partsOf(person(345, true), frameOf('walk', 0.3));
    expect(parts).toContain('skirt');
    expect(parts).toContain('cloak');
    expect(parts).not.toContain('leg');
    expect(parts.filter((p) => p === 'foot')).toHaveLength(2);
  });

  it('puts the soft shadows behind the character', () => {
    const [far, near] = flat(
      drawRig(person(364), frameOf('idle', 0), { facing: 1 }).node,
    );
    for (const n of [far, near])
      expect(n).toMatchObject({ type: 'ellipse', fill: { type: 'radial' } });
  });

  it('covers the knees with the robe at every moment of a walk', () => {
    const rig = person(345, true);
    for (let t = 0; t < 2; t += 0.05) {
      const drawing = drawRig(rig, frameOf('walk', t), { facing: 1 });
      const knees = drawing.rigOutline.pivots.filter((p) =>
        p.name.startsWith('knee'),
      );
      const skirt = flat(drawing.node).find(
        (n) => n.type === 'bent' && n.part === 'skirt',
      );
      if (skirt?.type !== 'bent') throw new Error('No skirt');
      for (const { at } of knees) {
        // The row of the grid that is the closest to the knee.
        const row = Array.from({ length: skirt.rows + 1 }, (_, r) =>
          Array.from({ length: skirt.columns + 1 }, (_, c) => {
            const i = 2 * (r * (skirt.columns + 1) + c);
            return { x: skirt.corners[i]!, y: skirt.corners[i + 1]! };
          }),
        ).reduce((a, b) =>
          Math.abs(b[2]!.y - at.y) < Math.abs(a[2]!.y - at.y) ? b : a,
        );
        expect(at.x).toBeGreaterThan(row[0]!.x);
        expect(at.x).toBeLessThan(row.at(-1)!.x);
      }
    }
  });

  it('draws the near arm again in front of the head, but not over the cape', () => {
    const robed = person(300, true);
    const caped: JointedRig = {
      ...robed,
      cape: {
        outline: [
          { x: 60, y: 20 },
          { x: 120, y: 20 },
          { x: 120, y: 110 },
          { x: 60, y: 110 },
        ],
        forearm: {
          back: [
            { x: 5, y: 180 },
            { x: 5, y: 270 },
          ],
          front: [
            { x: 55, y: 180 },
            { x: 55, y: 270 },
          ],
        },
      },
      drawOrder: ['armNear', 'cloak', 'head', 'face', 'handNear', 'armFront'],
    };
    const nodesOf = (rig: JointedRig) =>
      drawRig(rig, frameOf('dance', 1), { facing: 1 }).node;
    const parts = (n: DrawNode) =>
      flat(n).flatMap((x) => ('part' in x ? [x.part] : []));
    const node = nodesOf(caped);
    expect(parts(node).lastIndexOf('arm')).toBeGreaterThan(
      parts(node).lastIndexOf('head'),
    );
    expect(parts(node).indexOf('arm')).toBeLessThan(
      parts(node).indexOf('cloak'),
    );
    // Both arms, and the copy.
    expect(parts(node).filter((p) => p === 'arm')).toHaveLength(3);
    expect(parts(nodesOf(robed)).filter((p) => p === 'arm')).toHaveLength(2);

    const clips = (n: DrawNode): string[] =>
      n.type === 'group'
        ? [
            ...(n.clip?.type === 'path' ? [n.clip.d] : []),
            ...n.children.flatMap(clips),
          ]
        : [];
    // The eye has a clip too, with one outline.
    const clip = clips(node).filter((d) => d.split('Z').length > 2);
    expect(clip).toHaveLength(1);
    // Everything and the forearm go one way around, and the cape the other.
    const areas = clip[0]!
      .split('Z')
      .filter(Boolean)
      .map((o) => {
        const ps = o
          .slice(1)
          .split('L')
          .map((p) => p.split(' ').map(Number) as [number, number]);
        return ps.reduce((sum, [x, y], i) => {
          const [u, v] = ps[(i + 1) % ps.length]!;
          return sum + x * v - u * y;
        }, 0);
      });
    expect(areas.map(Math.sign)).toEqual([1, -1, 1]);
  });

  it('shows the front head when the character looks at the camera', () => {
    const rig = person(364);
    const frame = frameOf('walk', 0.5);
    expect(partsOf(rig, frame)).toContain('head');
    const looking = partsOf(rig, { ...frame, look: { camera: true } });
    expect(looking).toContain('headFront');
    expect(looking).not.toContain('head');
  });
});

/** A flat background where one rig pixel is one frame pixel. */
const ground: Background = {
  width: 1600,
  height: 900,
  layers: [{ id: 'ground', svg: 'ground.svg', depth: 1 }],
  ground: { layer: 'ground', start: { x: 800, y: 700 }, actorScale: 1 },
};

describe('actions one after another', () => {
  const rig = person(364);
  const play = (actions: Action[], t: number) => {
    const actor: CastActor = {
      id: 'a',
      asset: { kind: 'character', id: 'x' },
      at: { x: 100, y: 700 },
      facing: 1,
      settings: { scale: 1, colors: {}, pieces: {} },
      actions,
    };
    const state = actorStateAt(actor, 'jointed', ground, t);
    const clip = clipOf('jointed', state.clip);
    const time = clip.loops
      ? state.clipT % clip.duration
      : Math.min(state.clipT, clip.duration);
    const frame = clip.frameAt(time) as JointedFrame;
    const drawing = drawRig(
      rig,
      { ...frame, ...state.jointed },
      { facing: state.facing },
    );
    const at = new Map(
      drawing.rigOutline.pivots.map((p) => [
        p.name,
        { x: p.at.x + state.at.x, y: p.at.y },
      ]),
    );
    return { state, at };
  };

  it.each([
    [
      'a walk that stops',
      [{ id: '1', t: 0, clip: 'walk', path: [{ x: 700, y: 700 }] }],
      'wave',
    ],
    ['standing up', [{ id: '1', t: 0, clip: 'sit' }], 'idle'],
    ['a walk that starts', [{ id: '1', t: 0, clip: 'idle' }], 'walk'],
    ['a dance after a bow', [{ id: '1', t: 0, clip: 'bow' }], 'dance'],
  ] as const)('move smoothly: %s', (_, first, clip) => {
    const next: Action = {
      id: '2',
      t: 1.3,
      clip,
      ...(clip === 'walk' && { path: [{ x: 700, y: 700 }] }),
    };
    const actions = [...(first as unknown as Action[]), next];
    const fps = 60;
    for (let t = 1; t < 3; t += 1 / fps) {
      const a = play(actions, t).at;
      const b = play(actions, t + 1 / fps).at;
      for (const [name, p] of a) {
        const q = b.get(name)!;
        // A hand in a wave moves by about 35 px in one frame.
        expect(
          Math.hypot(q.x - p.x, q.y - p.y),
          `${name} at ${t.toFixed(2)}`,
        ).toBeLessThan(45);
      }
    }
  });

  it('stand after a clip that plays once', () => {
    const bow: Action = { id: '1', t: 1, clip: 'bow' };
    const { duration } = clipOf('jointed', 'bow');
    expect(play([bow], 1.5).state.clip).toBe('bow');
    expect(play([bow], 1.1 + duration).state.clip).toBe('idle');
  });

  it('turn the face to the camera and back', () => {
    const actions: Action[] = [
      { id: '1', t: 0, clip: 'idle', look: 'camera' },
      { id: '2', t: 2, clip: 'wave' },
    ];
    const camera = (t: number) => play(actions, t).state.jointed?.look?.camera;
    expect(camera(1)).toBe(true);
    expect(camera(2.5) ?? false).toBe(false);
  });
});

describe('getting up to walk', () => {
  it.each([170, 364])('keeps the hips up on legs of %i', (leg) => {
    const body = bodyOf(person(leg));
    const seat = -motionPose(body, 'sit', 1).hip.y;
    for (let since = 0; since < 1; since += 1 / 60) {
      const { hip } = blendedPose(body, {
        motion: 'walk',
        t: since,
        since,
        speed: 1,
        travel: JOINTED_WALK_SPEED,
        before: {
          motion: 'sit',
          t: 1,
          speed: 1,
          travel: 0,
          turned: false,
          since: 1,
        },
      });
      expect(-hip.y).toBeGreaterThan(seat - 0.05 * leg);
    }
  });
});

describe('the clips of jointed characters', () => {
  it('loop, except for the bow and the jump', () => {
    expect(
      clipsFor('jointed')
        .filter((c) => !c.loops)
        .map((c) => c.id),
    ).toEqual(['bow', 'jump']);
  });

  it('walk at one speed whatever the length of the legs is', () => {
    const walk = clipOf('jointed', 'walk');
    const end = walk.frameAt(walk.duration - 1e-9);
    if (!('travel' in end)) throw new Error('No travel');
    expect(end.travel / walk.duration).toBeCloseTo(JOINTED_WALK_SPEED, 3);
  });
});

it('draws the bushy brows of a face to the camera as mirror images', () => {
  const rig = person(200);
  const at = (x: number) => ({
    ...eye,
    eye: { ...eye.eye, cx: x },
    brow: { bushy: 0.6, angle: 0 },
  });
  const nodes = faceNodes(
    { ...rig, faceFront: { eyes: [at(-30), at(30)], mouth } },
    'front',
    0,
    { ...RESTING_FACE, expression: { angry: 1 } },
  );
  const brows = nodes.flatMap((n) =>
    n.type === 'path' && n.fill === rig.colors.line && n.d.includes('C')
      ? [[...n.d.matchAll(/(-?[\d.]+) -?[\d.]+/g)].map((m) => Number(m[1]))]
      : [],
  );
  expect(brows).toHaveLength(2);
  const [left, right] = brows as [number[], number[]];
  left.forEach((x, i) => expect(Math.abs(x + right[i]!)).toBeLessThan(0.03));
  // The tuft is at the outer end, so the brow reaches further out than in.
  expect(-30 - Math.min(...left)).toBeGreaterThan(Math.max(...left) + 30);
});
