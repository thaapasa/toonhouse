type Rgb = readonly [number, number, number];

const parseHex = (hex: string): Rgb => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

const times = (a: Rgb, b: Rgb): Rgb => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];

/** Makes the shadow tone of a color: darker, and a little bluer. */
const SHADOW: Rgb = [0.62, 0.63, 0.7];
/** The far arm and leg are darker than the near ones. */
const FAR: Rgb = [0.74, 0.77, 0.84];

/** New colors for some roles. A role that is missing keeps its drawn color. */
export type ColorSet = Readonly<Record<string, string>>;

export const OUTFITS = {
  blue: {},
  green: {
    jacket: '#4f8a4c',
    scarf: '#f0b32e',
    trousers: '#6d6a72',
    shirt: '#f4ead2',
    boot: '#7a4a2c',
  },
  red: {
    jacket: '#c8413a',
    scarf: '#f3e3c0',
    trousers: '#3f5d86',
    shirt: '#e9eef2',
    boot: '#5b3b2b',
  },
  purple: {
    jacket: '#8059b0',
    scarf: '#35b3a4',
    trousers: '#d9cdb8',
    shirt: '#fdf3d9',
    boot: '#a0673c',
  },
} satisfies Record<string, ColorSet>;
export type OutfitName = keyof typeof OUTFITS;

export const HAIRS = {
  brown: {},
  black: { hair: '#2f2f3d', 'hair-shadow': '#1f1f2a', brow: '#1d1a20' },
  blond: { hair: '#dcae55', brow: '#8a5f25' },
  red: { hair: '#b4502a', brow: '#6e2c14' },
} satisfies Record<string, ColorSet>;
export type HairName = keyof typeof HAIRS;

/** The color of each role of the drawings, with the picked sets on top. */
export class Colors {
  private readonly set: ColorSet;
  private readonly known = new Map<string, string>();

  constructor(...sets: ColorSet[]) {
    this.set = Object.assign({}, ...sets);
  }

  /** `drawn` is the color in the SVG. */
  of(role: string, drawn: string, far: boolean) {
    const key = far ? `far ${role}` : role;
    let color = this.known.get(key);
    if (!color) {
      const rgb = far
        ? times(this.pick(role, drawn), FAR)
        : this.pick(role, drawn);
      color = `rgb(${rgb.map(Math.round).join(' ')})`;
      this.known.set(key, color);
    }
    return color;
  }

  private pick(role: string, drawn: string): Rgb {
    const own = this.set[role];
    if (own) return parseHex(own);
    const base = this.set[role.replace(/-shadow$/, '')];
    return base ? times(parseHex(base), SHADOW) : parseHex(drawn);
  }
}
