// Plays every clip on every character and prop of the library, and draws
// every background in several kinds of weather, so that a new asset can't
// break the renderer without a failing test.
import { type Background, type Clip, EXPRESSION_KINDS } from '@toonhouse/model';
import {
  clipsFor,
  drawnEyeOf,
  drawRig,
  drawScene,
  restClip,
  restingSky,
  type SkyWeather,
  wholeBackground,
} from '@toonhouse/renderer';
import { describe, expect, it } from 'vitest';

import { isTextKey } from '../i18n/index.tsx';
import { BACKGROUNDS, CHARACTERS, LIBRARY, PROPS } from './index.ts';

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

const rigCases = [...CHARACTERS, ...PROPS].flatMap((asset) =>
  clipsFor(asset.rig.kind).map(
    (clip) => [`${asset.id} ${clip.id}`, asset.rig, clip] as const,
  ),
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

    it('draws finite numbers at every frame', () => {
      for (const t of frameTimes(clip)) {
        const drawing = drawRig(rig, clip.frameAt(t), { facing: 1 });
        for (const n of numbers(drawing)) expect(Number.isFinite(n)).toBe(true);
      }
    });
  });
});

describe('library faces', () => {
  describe.each(CHARACTERS.map((c) => [c.id, c.rig] as const))(
    '%s',
    (_, rig) => {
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
    },
  );
});

/** The characters whose eye and mouth the renderer draws whole. */
const drawnFaces = CHARACTERS.flatMap(({ id, rig }) => {
  if (rig.kind === 'prop') return [];
  const eye = drawnEyeOf(rig.face);
  return eye ? [[id, rig, eye] as const] : [];
});

describe.each(drawnFaces)('drawn face of %s', (_, rig, eye) => {
  it('has the colors of its eye and no mouth patch', () => {
    if (rig.kind !== 'bird') expect(rig.parts.mouthPatch).toBeUndefined();
    expect(rig.colors.eye).toBeDefined();
    expect(rig.colors.pupil).toBeDefined();
  });

  it('keeps the pupil inside the eye box at its reach', () => {
    const { cx, cy, rx, ry } = rig.face.eye;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const x = eye.pupilAt.x + dx * eye.reach.x;
      const y = eye.pupilAt.y + dy * eye.reach.y;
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

describe('library texts', () => {
  // The user picks the colors by the names of the color settings.
  it('has a name for every color setting', () => {
    const ids = [...CHARACTERS, ...PROPS].flatMap(
      (a) => a.rig.colorSettings?.map((s) => s.id) ?? [],
    );
    const missing = ids.filter((id) => !isTextKey(`colorSetting.${id}`));
    expect(missing).toEqual([]);
  });
});
