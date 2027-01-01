// Draws a character or a prop to a PNG with the renderer of the app, so that a
// rig can be checked by eye without a browser.
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { Resvg } from '@resvg/resvg-js';

import type {
  Action,
  ArmAction,
  Background,
  ClipFrame,
  ClipId,
  ExpressionKind,
  Gesture,
  Hand,
  JointedFrame,
  Matrix,
  PieceChoice,
  Rig,
} from '../packages/model/src/index.ts';
import type { CastActor, DrawNode } from '../packages/renderer/src/index.ts';
import {
  actorStateAt,
  clipOf,
  colorRig,
  DEFAULT_BUBBLE_FONT,
  drawRig,
  multiplyColor,
  partBounds,
  pieceRig,
  pieceSettings,
  presetColors,
  presetPatterns,
  sceneFrame,
} from '../packages/renderer/src/index.ts';
import { bentShapes, type PartArt } from '../packages/stage/src/bent.ts';
import { BENT_UNIT } from '../packages/stage/src/paths.ts';

const usage = `Usage: pnpm render-rig <folder of the asset> <output.png> [options]

Draws one picture for each time, side by side.

Options:
  --clip <id>        The clip to play (default: idle)
  --at <times>       Seconds in the clip or the script, such as 0,0.5,1
                     (default: 0)
  --script <text>    Plays actions one after another instead of one clip, to
                     check the changes between them. Each is a clip with its
                     start time, and a walk has the distance too, such as
                     'walk 0.5 400; bow 3; idle 6'
  --hold <text>      Holds a prop: its folder, the hand, and when the character
                     picks it up and puts it down, such as
                     'assets/packs/fantasy/props/lantern far 1 5'. Without the
                     times, the character has it from the start. You can give
                     two.
  --prop-at <x,y>    Where the props stand before that (default: 130,2)
  --wave <text>      The hand that waves, and when it starts and ends, such as
                     'near 1 3'
  --gesture <text>   What a hand does on top of the clip, raise, hip or think,
                     and when it starts and ends, such as 'think near 1 3'.
                     Without the times, it goes on all the time.
  --point <text>     The hand that points, where, and when it starts and ends,
                     such as 'near 300,-200 1 3'. The times are as in --gesture,
                     and the point is in rig pixels from where the character
                     starts.
  --camera           The head looks at the camera
  --face <kind>      An expression, such as happy
  --talk <n>         How open the mouth is from the talking, from 0 to 1
  --blink <n>        How closed the eyes are, from 0 to 1
  --colors <list>    Color presets, such as hair=black,jacket=red
  --pieces <list>    Options of the piece settings, such as head=classic
  --box <x,y,w,h>    What to show, in rig pixels from the ground point
                     (default: the whole character)
  --scale <n>        Image pixels for each rig pixel (default: 1)
  --columns <n>      The pictures in a row (default: all)
  --bones            Draws the bones on top
  --left             The character faces left
  --background <c>   A color (default: #cfe3ee)`;

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    clip: { type: 'string', default: 'idle' },
    at: { type: 'string', default: '0' },
    script: { type: 'string' },
    hold: { type: 'string', multiple: true, default: [] },
    'prop-at': { type: 'string', default: '130,2' },
    wave: { type: 'string', multiple: true, default: [] },
    gesture: { type: 'string', multiple: true, default: [] },
    point: { type: 'string', multiple: true, default: [] },
    camera: { type: 'boolean' },
    face: { type: 'string', default: 'neutral' },
    talk: { type: 'string', default: '0' },
    blink: { type: 'string' },
    colors: { type: 'string' },
    pieces: { type: 'string' },
    box: { type: 'string' },
    scale: { type: 'string', default: '1' },
    columns: { type: 'string' },
    bones: { type: 'boolean' },
    left: { type: 'boolean' },
    background: { type: 'string', default: '#cfe3ee' },
    help: { type: 'boolean', short: 'h' },
  },
});
const [folder, output] = positionals;
if (o.help || !folder || !output) {
  console.log(usage);
  process.exit(o.help ? 0 : 1);
}

/** The choices of a list such as `hair=black,jacket=red`. */
const choices = (list: string | undefined): Record<string, string> =>
  Object.fromEntries(
    (list ?? '')
      .split(',')
      .filter(Boolean)
      .map((c) => c.split('=') as [string, string]),
  );

async function readRig(folder: string, pieces: PieceChoice = {}) {
  const file = join(folder, 'rig.json');
  const base = JSON.parse(await readFile(file, 'utf8')) as Rig;
  for (const [id, option] of Object.entries(pieces)) {
    const setting = pieceSettings(base).find((s) => s.id === id);
    if (!setting?.options.some((o) => o.id === option))
      throw new Error(`${file} has no piece option ${id}=${option}`);
  }
  const rig = pieceRig(base, pieces);
  const sources: Record<string, string> = {};
  for (const [id, part] of Object.entries(rig.parts)) {
    const read = (svg: string) => readFile(resolve(dirname(file), svg), 'utf8');
    sources[id] = await read(part.svg);
    for (const l of part.layers ?? [])
      sources[`${id}.${l.id}`] = await read(l.svg);
  }
  return { rig, sources };
}

const { rig: library, sources } = await readRig(folder, choices(o.pieces));
const choice = choices(o.colors);
const colors = presetColors(library, choice);
const rig = colorRig(library, colors);
let art: PartArt = {
  sources,
  colors,
  patterns: presetPatterns(library, choice),
};

const BG: Background = {
  width: 4000,
  height: 1000,
  layers: [{ id: 'g', svg: '', depth: 1 }],
  ground: { layer: 'g', actorScale: 1, start: { x: 0, y: 0 } },
} as unknown as Background;

const facing = o.left ? -1 : 1;
const actions = o.script?.split(';').map((text, i): Action => {
  const [clip, t, distance] = text.trim().split(/\s+/);
  return {
    id: String(i),
    t: Number(t),
    clip: clip as ClipId,
    ...(distance && { path: [] }),
    ...(o.camera && { look: 'camera' as const }),
  };
});
// Each walk goes on from where the one before it ends.
let walked = 0;
actions?.forEach((a, i) => {
  const distance = Number(o.script!.split(';')[i]!.trim().split(/\s+/)[2] ?? 0);
  if (!distance) return;
  walked += distance;
  a.path = [{ x: walked, y: 0 }];
});

const props = await Promise.all(
  o.hold.map(async (text, i) => {
    const [path = '', hand = 'near', start, end] = text.trim().split(/\s+/);
    const { rig, sources } = await readRig(path);
    const action: ArmAction = {
      type: 'hold',
      id: `h${i}`,
      t: Number(start ?? 0),
      hand: hand as Hand,
      prop: `p${i}`,
      ...(end && { length: Number(end) - Number(start) }),
    };
    return { id: `p${i}`, rig, action, art: { sources } };
  }),
);
const waves = o.wave.map((text, i): ArmAction => {
  const [hand, start, end] = text.trim().split(/\s+/);
  return {
    type: 'wave',
    id: `w${i}`,
    t: Number(start),
    hand: hand as Hand,
    length: Number(end) - Number(start),
  };
});
/** From long before the start until long after the end, without the times. */
const spanOf = (start = '-9', end = '9999') => ({
  t: Number(start),
  length: Number(end) - Number(start),
});
const gestures = o.gesture.map((text, i): ArmAction => {
  const [gesture, hand, start, end] = text.trim().split(/\s+/);
  return {
    type: 'gesture',
    id: `g${i}`,
    gesture: gesture as Gesture,
    hand: hand as Hand,
    ...spanOf(start, end),
  };
});
const pointing = o.point.map((text, i): ArmAction => {
  const [hand, target = '', start, end] = text.trim().split(/\s+/);
  const [x = 0, y = 0] = target.split(',').map(Number);
  return {
    type: 'point',
    id: `t${i}`,
    hand: hand as Hand,
    target: { at: { x, y } },
    ...spanOf(start, end),
  };
});
const arms = [
  ...props.map((p) => p.action),
  ...waves,
  ...gestures,
  ...pointing,
];

/** The character with its props, as a scene draws them. */
function withProps(t: number) {
  const [x = 0, y = 0] = o['prop-at'].split(',').map(Number);
  const settings = { colors: {}, pieces: {}, scale: 1 };
  const actor = {
    id: 'a',
    asset: { kind: 'character' as const, id: 'a' },
    at: { x: 0, y: 0 },
    facing: facing as 1 | -1,
    actions: actions ?? [{ id: '0', t: 0, clip: o.clip as ClipId }],
    arms,
    expressions: [{ id: 'e', t: 0, kind: o.face as ExpressionKind }],
    settings: { ...settings, colors: choice },
  };
  const frame = sceneFrame(
    {
      id: 's',
      background: 'g',
      actors: [
        actor,
        ...props.map((p) => ({
          id: p.id,
          asset: { kind: 'prop' as const, id: p.id },
          at: { x, y },
          facing: 1 as const,
          actions: [],
          settings,
        })),
      ],
    },
    BG,
    {
      rig: (a) =>
        a.id === 'a' ? library : props.find((p) => p.id === a.id)?.rig,
      background: () => BG,
      actorFont: () => DEFAULT_BUBBLE_FONT,
      backgroundFont: () => DEFAULT_BUBBLE_FONT,
    },
    t,
  );
  const placed = frame.actors[0]!;
  const at = placed.state.at.x;
  const standing = frame.actors.slice(1).flatMap((p): DrawNode[] =>
    p.drawing
      ? [
          {
            type: 'group',
            actor: p.actor.id,
            transform: [1, 0, 0, 1, p.state.at.x - at, p.state.at.y],
            children: [p.drawing.node],
          },
        ]
      : [],
  );
  const node: DrawNode = {
    type: 'group',
    children: [placed.drawing!.node, ...standing],
  };
  return { x: at, drawing: { node, rigOutline: placed.rigOutline } };
}

function frameAt(t: number): { frame: ClipFrame; x: number; facing: 1 | -1 } {
  const adjust = (frame: ClipFrame): ClipFrame =>
    o.blink !== undefined && 'blink' in frame
      ? { ...frame, blink: Number(o.blink) }
      : frame;
  if (!actions) {
    const frame = clipOf(rig.kind, o.clip as ClipId).frameAt(t);
    const look: Pick<JointedFrame, 'look'> = o.camera
      ? { look: { camera: true } }
      : {};
    return {
      frame: adjust(frame.kind === 'jointed' ? { ...frame, ...look } : frame),
      x: 0,
      facing,
    };
  }
  const actor = {
    id: 'a',
    asset: { kind: 'character', id: 'a' },
    at: { x: 0, y: 0 },
    facing,
    actions,
    settings: { colors: {}, pieces: {}, scale: 1 },
  } as unknown as CastActor;
  const state = actorStateAt(actor, rig.kind, BG, t);
  const clip = clipOf(rig.kind, state.clip);
  const time = clip.loops
    ? state.clipT % clip.duration
    : Math.min(state.clipT, clip.duration);
  const frame = clip.frameAt(time);
  return {
    frame: adjust(
      frame.kind === 'jointed' ? { ...frame, ...state.jointed } : frame,
    ),
    x: state.at.x,
    facing: state.facing,
  };
}

let ids = 0;
const matrix = (m: Matrix) => `transform="matrix(${m.join(' ')})"`;
const attrs = (list: Record<string, string | number | undefined>) =>
  Object.entries(list)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}="${v}"`)
    .join(' ');

/** The content of a layer in the colors of the character. */
function layerContent(key: string, tint: string | undefined): string {
  const svg = art.sources[key]!;
  const inside = svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1);
  return inside
    .slice(0, inside.lastIndexOf('</svg>'))
    .replace(/<\w+\b[^>]*>/g, (tag) => {
      const role = / class="(?:[^"]* )?c-([^" ]+)/.exec(tag)?.[1];
      const own = role === undefined ? undefined : art.colors?.[role];
      return tag.replace(
        /\s(fill|stroke)="(#[0-9a-fA-F]{6})"/g,
        (_, name: string, c: string) =>
          ` ${name}="${tint ? multiplyColor(own ?? c, tint) : (own ?? c)}"`,
      );
    });
}

function toSvg(n: DrawNode): string {
  switch (n.type) {
    case 'group': {
      const own = art;
      art = props.find((p) => p.id === n.actor)?.art ?? own;
      const inner = n.children.map(toSvg).join('');
      art = own;
      let clip = '';
      let use = '';
      if (n.clip) {
        const id = `c${ids++}`;
        const { type, ...shape } = n.clip;
        clip = `<clipPath id="${id}"><${type} ${attrs(shape)}/></clipPath>`;
        use = `clip-path="url(#${id})"`;
      }
      return `<g ${n.transform ? matrix(n.transform) : ''} ${attrs({ opacity: n.opacity })}>${clip}<g ${use}>${inner}</g></g>`;
    }
    case 'part':
      return `<g ${matrix(n.transform)}>${layerContent(n.layer ? `${n.part}.${n.layer}` : n.part, n.tint)}</g>`;
    case 'bent':
      return `<g transform="scale(${BENT_UNIT})">${bentShapes(
        n,
        n.layer ? `${n.part}.${n.layer}` : n.part,
        art,
      )
        .map((s) => {
          const path = `<path ${attrs({ d: s.d, fill: s.fill ?? 'none', stroke: s.stroke, 'stroke-width': s.strokeWidth, opacity: s.opacity })}/>`;
          if (!s.clip) return path;
          const id = `c${ids++}`;
          return `<clipPath id="${id}"><path d="${s.clip}"/></clipPath><g clip-path="url(#${id})">${path}</g>`;
        })
        .join('')}</g>`;
    case 'path':
      return `<path ${attrs({ d: n.d, fill: n.fill ?? 'none', stroke: n.stroke, 'stroke-width': n.strokeWidth, 'stroke-linecap': n.lineCap, 'stroke-linejoin': n.lineJoin })}/>`;
    case 'ellipse': {
      const { fill } = n;
      const shape = {
        cx: n.cx,
        cy: n.cy,
        rx: n.rx,
        ry: n.ry,
        opacity: n.opacity,
      };
      if (typeof fill === 'string')
        return `<ellipse ${attrs({ ...shape, fill })}/>`;
      const id = `c${ids++}`;
      const stops = fill.stops.map(
        (s) =>
          `<stop offset="${s.at}" stop-color="${fill.color}" stop-opacity="${s.opacity}"/>`,
      );
      return `<radialGradient id="${id}">${stops.join('')}</radialGradient><ellipse ${attrs({ ...shape, fill: `url(#${id})` })}/>`;
    }
    case 'rect':
      return `<rect ${attrs({ x: n.x, y: n.y, width: n.width, height: n.height, fill: n.fill as string })}/>`;
    case 'text':
      return '';
  }
}

const times = o.at.split(',').map(Number);
const drawings = times.map((t) => {
  if (arms.length > 0) return withProps(t);
  const { frame, x, facing: side } = frameAt(t);
  const face = {
    talking: Number(o.talk) > 0,
    open: Number(o.talk),
    expression: { [o.face as ExpressionKind]: 1 },
  };
  return { x, drawing: drawRig(rig, frame, { facing: side, face }) };
});

const boxes = drawings.map((d) => partBounds(d.drawing.node)!);
const pad = 20;
const left = Math.min(...boxes.map((b) => b.x)) - pad;
const top = Math.min(...boxes.map((b) => b.y)) - pad;
const [bx, by, bw, bh] = o.box?.split(',').map(Number) ?? [
  left,
  top,
  Math.max(...boxes.map((b) => b.x + b.width)) + pad - left,
  pad - top,
];
const columns = Number(o.columns ?? times.length);
const rows = Math.ceil(times.length / columns);
const cells = drawings.map(({ x, drawing }, i) => {
  const cx = (i % columns) * bw!;
  const cy = Math.floor(i / columns) * bh!;
  // Marks on the ground every 100 pixels show a foot that slides.
  const marks = Array.from({ length: Math.ceil(bw! / 100) + 1 }, (_, k) => {
    const at = Math.floor((bx! + x) / 100) * 100 + k * 100 - x;
    return `<rect x="${at - 1}" y="0" width="2" height="8" fill="#0006"/>`;
  });
  const bones = o.bones
    ? drawing.rigOutline.bones
        .map(
          (c) =>
            `<polyline points="${c.map((p) => `${p.x},${p.y}`).join(' ')}" fill="none" stroke="#e0218a" stroke-width="3"/>`,
        )
        .join('')
    : '';
  return `<svg x="${cx}" y="${cy}" width="${bw}" height="${bh}" viewBox="${bx} ${by} ${bw} ${bh}"><rect x="${bx}" y="0" width="${bw}" height="1.5" fill="#0004"/>${marks.join('')}${toSvg(drawing.node)}${bones}</svg>`;
});
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${columns * bw!} ${rows * bh!}" width="${columns * bw!}" height="${rows * bh!}">${cells.join('')}</svg>`;
const image = new Resvg(svg, {
  fitTo: { mode: 'zoom', value: Number(o.scale) },
  background: o.background,
}).render();
await writeFile(output, image.asPng());
console.log(output, `${image.width}x${image.height}`);
