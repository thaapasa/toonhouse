import { GROUND_PERIOD } from './walk.ts';

/** The part of the world that the canvas shows. */
export interface View {
  x: number;
  y: number;
  /** World units from the top to the bottom of the canvas. */
  height: number;
}

/** Where the ground line is in the picture, from 0 to 1. */
const GROUND_LINE = 0.825;

/** The colors of the sky, by the place in the picture from the top. */
const SKY = [
  [0, '#79bedd'],
  [0.17, '#8ed1e8'],
  [0.33, '#a8e9f1'],
  [0.5, '#c2f4f2'],
  [0.65, '#c8f6f2'],
] as const;

/** The background: a sky drawn in code, and the paths of `woodland.svg`. */
export class Woodland {
  private readonly paths: { path: Path2D; color: string }[];
  private readonly width: number;
  private readonly height: number;

  private constructor(svg: Element) {
    this.paths = [...svg.querySelectorAll('path')].map((path) => ({
      path: new Path2D(path.getAttribute('d')!),
      color: path.getAttribute('fill')!,
    }));
    const box = svg.getAttribute('viewBox')!.split(' ').map(Number);
    this.width = box[2]!;
    this.height = box[3]!;
  }

  static async load() {
    const response = await fetch('./explorer/woodland.svg');
    if (!response.ok) throw new Error(`woodland.svg: ${response.status}`);
    const parser = new DOMParser();
    return new Woodland(
      parser.parseFromString(await response.text(), 'image/svg+xml')
        .documentElement,
    );
  }

  /** `aspect` is the width of the canvas divided by its height. */
  draw(g: CanvasRenderingContext2D, view: View, aspect: number) {
    const width = GROUND_PERIOD / 2;
    const scale = width / this.width;
    const height = this.height * scale;
    const top = -GROUND_LINE * height;
    const half = (view.height * aspect) / 2;

    const sky = g.createLinearGradient(0, top, 0, top + height);
    for (const [at, color] of SKY) sky.addColorStop(at, color);
    g.fillStyle = sky;
    g.fillRect(view.x - half, view.y - view.height, 2 * half, 2 * view.height);

    const first = Math.floor((view.x - half) / width + 0.5);
    const last = Math.floor((view.x + half) / width + 0.5);
    for (let i = first; i <= last; i++) {
      g.save();
      g.translate(i * width, top);
      // Every second copy is a mirror image, so the picture has no seams.
      g.scale(i % 2 === 0 ? scale : -scale, scale);
      g.translate(-this.width / 2, 0);
      // The paths reach past the frame. The clip ends at whole pixels, because
      // a partly covered pixel would show as a line between the copies.
      const { a, e } = g.getTransform();
      const ends = [e, e + a * this.width].map(Math.round);
      const left = Math.min(...ends);
      g.save();
      g.resetTransform();
      g.beginPath();
      g.rect(left, 0, Math.max(...ends) - left, g.canvas.height);
      g.restore();
      g.clip();
      for (const { path, color } of this.paths) {
        g.fillStyle = color;
        g.fill(path);
      }
      g.restore();
    }
  }
}
