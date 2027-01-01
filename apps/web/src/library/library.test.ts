// Plays every clip on every character and prop of the library, and draws
// every background in several kinds of weather, so that a new asset can't
// break the renderer without a failing test.
import {
  type Background,
  type Clip,
  EXPRESSION_KINDS,
  type JointedRig,
  type Pt,
  type SkyArt,
} from '@toonhouse/model';
import {
  type CastActor,
  clipsFor,
  drawnEyeOf,
  drawRig,
  drawScene,
  pieceSettings,
  pieceVariants,
  restClip,
  restingSky,
  SHARED_SKY,
  type SkyWeather,
  wholeBackground,
} from '@toonhouse/renderer';
import { describe, expect, it } from 'vitest';

import { isTextKey } from '../i18n/index.tsx';
import {
  actorAsset,
  BACKGROUNDS,
  CHARACTERS,
  LIBRARY,
  pieceAsset,
  PROPS,
  type RigAsset,
} from './index.ts';

const skySvgs = import.meta.glob<string>(
  ['../../../../assets/packs/*/sky/*.svg', '../../../../assets/sky/*.svg'],
  { eager: true, query: '?raw', import: 'default' },
);
const skyJson = import.meta.glob<SkyArt>(
  '../../../../assets/packs/*/sky/sky.json',
  { eager: true, import: 'default' },
);

/** Every number in a value, in a fixed order. */
function numbers(v: unknown): number[] {
  if (typeof v === 'number') return [v];
  if (Array.isArray(v)) return v.flatMap(numbers);
  if (v && typeof v === 'object') return Object.values(v).flatMap(numbers);
  return [];
}

/** The times to draw a clip at: 30 frames a second over one loop. */
const frameTimes = (clip: Clip) =>
  Array.from({ length: Math.floor(clip.duration * 30) + 1 }, (_, i) => i / 30);

/** Each rig with its name, and with each other option of its pieces. */
const variants = (assets: readonly RigAsset[]) =>
  assets.flatMap(({ id, rig }) =>
    pieceVariants(rig).map(
      (r, i) => [i === 0 ? id : `${id} variant ${i}`, r] as const,
    ),
  );

const rigCases = variants([...CHARACTERS, ...PROPS]).flatMap(([name, rig]) =>
  clipsFor(rig.kind).map((clip) => [`${name} ${clip.id}`, rig, clip] as const),
);

describe('library rigs', () => {
  it('has characters and props', () => {
    expect(CHARACTERS.length).toBeGreaterThan(0);
    expect(PROPS.length).toBeGreaterThan(0);
  });

  describe.each(rigCases)('%s', (_, rig, clip) => {
    it('draws the same for the same time', () => {
      for (const t of [0, 0.37, clip.duration / 2]) {
        const draw = () => drawRig(rig, clip.frameAt(t), { facing: -1 });
        expect(draw()).toEqual(draw());
      }
    });

    it('ends where it starts when it loops', () => {
      if (rig.kind === 'jointed' || !clip.loops) return;
      const a = clip.frameAt(0);
      const b = clip.frameAt(clip.duration);
      const pa = numbers(a.pose);
      const pb = numbers(b.pose);
      pa.forEach((v, i) => expect(pb[i]).toBeCloseTo(v, 6));
      expect('blink' in b && b.blink).toBeCloseTo(
        'blink' in a ? a.blink : 0,
        6,
      );
    });

    // The pose of a jointed frame has no angles, so this compares the drawing.
    it('ends in the pose that it starts in', () => {
      if (rig.kind !== 'jointed') return;
      const at = (t: number) => {
        const frame = clip.frameAt(t);
        if ('blink' in frame) frame.blink = 0;
        return numbers(drawRig(rig, frame, { facing: 1 }));
      };
      const end = at(clip.duration - 1e-7);
      at(0).forEach((v, i) => expect(end[i]).toBeCloseTo(v, 1));
    });

    it('draws finite numbers at every frame', () => {
      for (const t of frameTimes(clip)) {
        const drawing = drawRig(rig, clip.frameAt(t), { facing: 1 });
        for (const n of numbers(drawing)) expect(Number.isFinite(n)).toBe(true);
      }
    });
  });
});

describe('library faces', () => {
  describe.each(variants(CHARACTERS))('%s', (_, rig) => {
    it('draws every expression, talking or not, with finite numbers', () => {
      for (const blink of [0, 1]) {
        const frame = { ...restClip(rig.kind).frameAt(0), blink };
        for (const kind of EXPRESSION_KINDS) {
          for (const strength of [0.5, 1]) {
            for (const open of [0, 0.5, 1]) {
              const face = {
                talking: open > 0,
                open,
                expression: { [kind]: strength, neutral: 1 - strength },
              };
              const drawing = drawRig(rig, frame, { facing: 1, face });
              for (const n of numbers(drawing))
                expect(Number.isFinite(n)).toBe(true);
              // The numbers in the path data don't show to `numbers`.
              expect(JSON.stringify(drawing)).not.toContain('NaN');
            }
          }
        }
      }
    });
  });
});

/**
 * Points along SVG path data, 16 on each segment. It reads the commands that
 * the hand-written face paths use, and throws on an arc, which it can't
 * sample.
 */
function pathPoints(d: string): Pt[] {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
  const points: Pt[] = [];
  let i = 0;
  let cmd = '';
  let at = { x: 0, y: 0 };
  let start = at;
  let last = at;
  const num = () => Number(tokens[i++]);
  const curve = (ps: Pt[]) => {
    for (let k = 1; k <= 16; k++) {
      const u = k / 16;
      // De Casteljau on the control points.
      let q = ps;
      while (q.length > 1) {
        q = q.slice(1).map((p, j) => ({
          x: q[j]!.x + (p.x - q[j]!.x) * u,
          y: q[j]!.y + (p.y - q[j]!.y) * u,
        }));
      }
      points.push(q[0]!);
    }
  };
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i]!)) cmd = tokens[i++]!;
    const rel = cmd === cmd.toLowerCase();
    const pt = (): Pt => {
      const x = num();
      const y = num();
      return rel ? { x: at.x + x, y: at.y + y } : { x, y };
    };
    switch (cmd.toUpperCase()) {
      case 'M':
        at = start = last = pt();
        points.push(at);
        // Pairs after a move are lines.
        cmd = rel ? 'l' : 'L';
        break;
      case 'L': {
        const p = pt();
        curve([at, p]);
        at = last = p;
        break;
      }
      case 'H': {
        const x = num();
        const p = { x: rel ? at.x + x : x, y: at.y };
        curve([at, p]);
        at = last = p;
        break;
      }
      case 'V': {
        const y = num();
        const p = { x: at.x, y: rel ? at.y + y : y };
        curve([at, p]);
        at = last = p;
        break;
      }
      case 'C': {
        const c1 = pt();
        const c2 = pt();
        const p = pt();
        curve([at, c1, c2, p]);
        at = p;
        last = c2;
        break;
      }
      case 'S': {
        const c1 = { x: 2 * at.x - last.x, y: 2 * at.y - last.y };
        const c2 = pt();
        const p = pt();
        curve([at, c1, c2, p]);
        at = p;
        last = c2;
        break;
      }
      case 'Q': {
        const c = pt();
        const p = pt();
        curve([at, c, p]);
        at = p;
        last = c;
        break;
      }
      case 'T': {
        const c = { x: 2 * at.x - last.x, y: 2 * at.y - last.y };
        const p = pt();
        curve([at, c, p]);
        at = p;
        last = c;
        break;
      }
      case 'Z':
        curve([at, start]);
        at = last = start;
        break;
      default:
        throw new Error(`Can't sample the ${cmd} command of ${d}`);
    }
  }
  return points;
}

/** Whether `p` is inside the polygon through `poly`. */
function insidePolygon(p: Pt, poly: Pt[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (
      a.y > p.y !== b.y > p.y &&
      p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
    ) {
      inside = !inside;
    }
  }
  return inside;
}

/** The characters with the eye that the renderer draws for them. */
const drawnFaces = CHARACTERS.flatMap(({ id, rig }) =>
  rig.kind === 'prop' ? [] : [[id, rig, drawnEyeOf(rig.face)] as const],
);

describe.each(drawnFaces)('drawn face of %s', (_, rig, eye) => {
  // The rig files are JSON, so the types don't check them.
  it('has the colors of its eye', () => {
    expect(rig.colors.eye).toBeDefined();
    expect(rig.colors.pupil).toBeDefined();
  });

  it('keeps the eye inside the clip of the lids, so a shut eye shows none of it', () => {
    const { eye: box, eyeClip } = rig.face;
    const clip = eyeClip ? pathPoints(eyeClip) : undefined;
    const covered = (p: Pt) =>
      clip
        ? insidePolygon(p, clip)
        : ((p.x - box.cx) / box.rx) ** 2 + ((p.y - box.cy) / box.ry) ** 2 < 1;
    // Each point needs a margin of 1 px inside the clip, since the edge of the
    // clip is smoothed and lets a line right at it show through.
    const margin = 1;
    const around = (p: Pt, r: number) =>
      Array.from({ length: 16 }, (_, k) => {
        const a = (k * Math.PI) / 8;
        return { x: p.x + r * Math.cos(a), y: p.y + r * Math.sin(a) };
      });
    for (const p of pathPoints(eye.shape)) {
      for (const q of around(p, margin)) {
        expect(covered(q), `white at ${q.x} ${q.y}`).toBe(true);
      }
    }
    // A line reaches half its width past its middle, in every direction.
    for (const line of eye.lines) {
      for (const p of pathPoints(line.d)) {
        for (const q of around(p, (line.width * eye.lineScale) / 2 + margin)) {
          expect(covered(q), `line at ${q.x} ${q.y}`).toBe(true);
        }
      }
    }
  });

  it('keeps the pupil inside the eye box at its reach', () => {
    const { cx, cy, rx, ry } = rig.face.eye;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      // In the pixels of the eye data, where the box of the eye is too.
      const x = eye.pupilAt.x + eye.pupilOffset.x + dx * eye.reach.x;
      const y = eye.pupilAt.y + eye.pupilOffset.y + dy * eye.reach.y;
      expect(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2).toBeLessThan(1);
    }
  });
});

/** A noon in fair weather, and a stormy night past midnight with everything. */
const skies = (bg: Background): [string, (t: number) => SkyWeather][] => [
  ['fair', (t) => ({ ...restingSky(bg), t, drift: 0.2 * t })],
  [
    'storm',
    (t) => ({
      ...restingSky(bg, 7),
      hour: 26.5,
      weather: { clouds: 1, cloudDark: 1, wind: -1, rain: 1, snow: 1, mist: 1 },
      drift: -t,
      t,
    }),
  ],
];

const backgroundCases = BACKGROUNDS.flatMap(({ id, background }) =>
  skies(background).map(
    ([name, sky]) => [`${id} ${name}`, background, sky] as const,
  ),
);

describe('library backgrounds', () => {
  it('has backgrounds', () => {
    expect(BACKGROUNDS.length).toBeGreaterThan(0);
  });

  describe.each(backgroundCases)('%s', (_, background, sky) => {
    const { rig } = CHARACTERS[0]!;
    const idle = restClip(rig.kind);
    const draw = (t: number) => {
      const { node } = drawRig(rig, idle.frameAt(t), { facing: 1 });
      const { x, y } = background.ground.start;
      return drawScene(
        background,
        wholeBackground(background),
        [{ id: 'a', node, x, y }],
        sky(t),
      );
    };

    it('draws the same for the same time', () => {
      for (const t of [0, 0.37, 10]) {
        expect(draw(t)).toEqual(draw(t));
      }
    });

    it('draws finite numbers', () => {
      for (let t = 0; t <= 20; t += 1) {
        for (const n of numbers(draw(t))) expect(Number.isFinite(n)).toBe(true);
      }
    });
  });
});

describe('library packs', () => {
  it('gives the default bubble font of the asset pack', () => {
    const { actorFont, backgroundFont } = LIBRARY;
    expect(actorFont({ kind: 'character', id: 'sunny/blond-boy' })).toBe(
      'comic-relief',
    );
    expect(backgroundFont('sunny/meadow')).toBe('comic-relief');
    expect(backgroundFont('adventure/harbor')).toBe('indie-flower');
    expect(backgroundFont(null)).toBe('comic-relief');
  });
});

describe('library skies', () => {
  const skyOf = (id: string) => {
    const { background, skyFiles } = BACKGROUNDS.find((b) => b.id === id)!;
    return { art: background.skyArt, files: skyFiles };
  };

  it('gives the backgrounds of a pack with its own sky those drawings', () => {
    const ids = BACKGROUNDS.map((b) => b.id);
    for (const id of ids.filter((i) => i.startsWith('fantasy/'))) {
      const { art, files } = skyOf(id);
      expect(art).not.toEqual(SHARED_SKY);
      expect(art!.clouds.length).toBeGreaterThanOrEqual(4);
      for (const url of Object.values(files))
        expect(url).toContain('/packs/fantasy/sky/');
    }
  });

  it('gives the other backgrounds the shared drawings', () => {
    for (const id of ['sunny/meadow', 'adventure/harbor']) {
      const { art, files } = skyOf(id);
      expect(art).toEqual(SHARED_SKY);
      for (const url of Object.values(files))
        expect(url).toContain('/assets/sky/');
    }
  });

  it('knows the size of every drawing', () => {
    for (const [path, svg] of Object.entries(skySvgs)) {
      const [, dir, file] = /^(.*\/)([^/]+)$/.exec(path)!;
      const art = skyJson[`${dir}sky.json`] ?? SHARED_SKY;
      const drawing = [art.sun, ...art.clouds].find((d) => d.svg === file);
      expect(svg, path).toContain(
        `viewBox="0 0 ${drawing?.width} ${drawing?.height}"`,
      );
    }
  });
});

describe('the pieces of an asset', () => {
  const elf = CHARACTERS.find((c) => c.id === 'fantasy/elf')!;
  const dwarf = CHARACTERS.find((c) => c.id === 'fantasy/dwarf')!;
  const head = { ...(dwarf.rig as JointedRig).parts.head };
  head.svg = `../dwarf/${head.svg}`;
  head.layers = [];
  const asset: RigAsset = {
    ...elf,
    rig: {
      ...(elf.rig as JointedRig),
      pieceSettings: [
        {
          id: 'head',
          options: [{ id: 'own' }, { id: 'dwarf', parts: { head } }],
        },
      ],
    },
  };

  it('have SVG files of their own', () => {
    expect(pieceAsset(asset, undefined)).toBe(asset);
    expect(pieceAsset(asset, { head: 'own' })).toBe(asset);
    const other = pieceAsset(asset, { head: 'dwarf' });
    expect(other.files.head).toBe(dwarf.files.head);
    expect(other.files.torso).toBe(elf.files.torso);
    // The drawings keep what they have loaded by this object.
    expect(pieceAsset(asset, { head: 'dwarf' })).toBe(other);
  });

  it('come from the settings of the actor', () => {
    const actor: CastActor = {
      id: 'a',
      asset: { kind: 'character', id: elf.id },
      at: { x: 0, y: 0 },
      facing: 1,
      actions: [],
      settings: { scale: 1, colors: {}, pieces: { head: 'gone' } },
    };
    expect(actorAsset(actor)).toBe(elf);
  });
});

describe('library texts', () => {
  // The user picks the pieces by the names of the settings and the options.
  it('has a name for every piece setting and its options', () => {
    const keys = CHARACTERS.flatMap((c) =>
      pieceSettings(c.rig).flatMap((s) => [
        `pieceSetting.${s.id}`,
        ...s.options.map((o) => `pieceOption.${s.id}.${o.id}`),
      ]),
    );
    expect(keys.filter((key) => !isTextKey(key))).toEqual([]);
  });

  // The user picks the colors by the names of the color settings.
  it('has a name for every color setting', () => {
    const ids = [...CHARACTERS, ...PROPS].flatMap(
      (a) => a.rig.colorSettings?.map((s) => s.id) ?? [],
    );
    const missing = ids.filter((id) => !isTextKey(`colorSetting.${id}`));
    expect(missing).toEqual([]);
  });
});
