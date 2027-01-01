import type { RoleColors, RolePatterns } from '@toonhouse/model';
import type { RigDrawing } from '@toonhouse/renderer';
import { Drawing, type PartSources, PartSymbols } from '@toonhouse/stage';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { useI18n } from '../i18n/index.tsx';
import type { PanZoom } from '../panZoom.ts';
import type { Box } from './DragHandles.tsx';
import { BonesIcon, FlipIcon, GroundIcon } from './icons.tsx';
import { usePanZoom } from './usePanZoom.ts';
import { ZoomBar } from './ZoomBar.tsx';

/** Sheet pixels from the ground to the top of the hair, about. */
const CHARACTER_HEIGHT = 860;
/** Where the middle of the character is by default, from the top of the view. */
const MIDDLE_AT = 0.45;
/** Ground marks. A walk clip moves a whole number of these per loop. */
const MARK_SPACING = 81;

export interface ViewOptions {
  bones: boolean;
  /** The face of a jointed character looks at the camera. */
  camera: boolean;
  ground: boolean;
  facing: 1 | -1;
  panZoom: PanZoom;
}

interface Props {
  prefix: string;
  parts: PartSources;
  /** The colors of the color roles, to preview a color preset. */
  colors: RoleColors;
  patterns: RolePatterns;
  drawing: RigDrawing;
  /** How far the character has walked, to move the ground. */
  travel: number;
  view: ViewOptions;
  onView(view: ViewOptions): void;
  /**
   * The height of the drawing above the ground, to fit it in the view. The
   * default fits a character.
   */
  fitHeight?: number | undefined;
  /** The width of the view that shows the whole drawing, if it is wide. */
  fitWidth?: number | undefined;
  /**
   * Drawn over the character, such as handles for editing the rig. Gets the
   * size of a screen pixel and the visible area.
   */
  overlay?: ((px: number, box: Box) => ReactNode) | undefined;
  /** Whether the character can look at the camera. */
  hasLook?: boolean;
}

export function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        const { width, height } = entry.contentRect;
        setSize({ width, height });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

export function Viewport({
  prefix,
  parts,
  colors,
  patterns,
  drawing,
  travel,
  view,
  onView,
  fitHeight = CHARACTER_HEIGHT,
  fitWidth = 0,
  overlay,
  hasLook = false,
}: Props) {
  const { tr } = useI18n();
  const [ref, { width, height }] = useSize();
  // Fit the character into 70 % of the height at 100 %, and a long prop, such
  // as a sword on the ground, into 90 % of the width.
  const fit = Math.min(
    (height * 0.7) / fitHeight,
    fitWidth > 0 ? (width * 0.9) / fitWidth : Infinity,
  );
  // The larger side of the drawing is the unit of the offset.
  const size = Math.max(fitHeight, fitWidth);
  const onPanZoom = (panZoom: PanZoom) => onView({ ...view, panZoom });
  const panZoomProps = usePanZoom(view.panZoom, onPanZoom, size * fit);
  const { zoom, offset } = view.panZoom;
  const scale = zoom * fit || 1;
  const vw = width / scale;
  const vh = height / scale;
  const middle = {
    x: offset.x * size,
    y: -fitHeight / 2 + (0.5 - MIDDLE_AT) * vh * zoom + offset.y * size,
  };
  const box = {
    x: middle.x - vw / 2,
    y: middle.y - vh / 2,
    width: vw,
    height: vh,
  };
  const viewBox = `${box.x} ${box.y} ${box.width} ${box.height}`;
  // The ground moves back under the feet as fast as the character walks.
  const shift =
    (((-travel * view.facing) % MARK_SPACING) + MARK_SPACING) % MARK_SPACING;
  const marks: number[] = [];
  const right = box.x + vw + MARK_SPACING;
  for (
    let x = Math.floor((box.x - shift) / MARK_SPACING) * MARK_SPACING + shift;
    x <= right;
    x += MARK_SPACING
  ) {
    marks.push(x);
  }
  const px = 1 / scale;

  return (
    <div className="viewport" ref={ref}>
      <div
        className="toolbar toolbar-left"
        role="toolbar"
        aria-label={tr('viewport')}
      >
        <button
          type="button"
          aria-pressed={view.bones}
          title={tr('bonesHint')}
          onClick={() => onView({ ...view, bones: !view.bones })}
        >
          <BonesIcon />
          {tr('bones')}
        </button>
        <button
          type="button"
          aria-pressed={view.ground}
          title={tr('groundHint')}
          onClick={() => onView({ ...view, ground: !view.ground })}
        >
          <GroundIcon />
          {tr('ground')}
        </button>
        <button
          type="button"
          aria-pressed={view.facing === -1}
          title={tr('flipHint')}
          onClick={() =>
            onView({ ...view, facing: view.facing === 1 ? -1 : 1 })
          }
        >
          <FlipIcon />
          {tr('flip')}
        </button>
        {hasLook && (
          <button
            type="button"
            aria-pressed={view.camera}
            title={tr('lookHint')}
            onClick={() => onView({ ...view, camera: !view.camera })}
          >
            {tr('look')}
          </button>
        )}
      </div>
      <ZoomBar panZoom={view.panZoom} onPanZoom={onPanZoom} />

      {width > 0 && (
        <svg
          {...panZoomProps}
          className="stage pan-stage"
          viewBox={viewBox}
          aria-hidden="true"
        >
          <PartSymbols
            prefix={prefix}
            sources={parts}
            colors={colors}
            patterns={patterns}
          />
          <line
            className="ground-line"
            x1={box.x}
            x2={box.x + vw}
            y1={0}
            y2={0}
            strokeWidth={px}
            strokeDasharray={`${4 * px} ${4 * px}`}
            // Keeps the dashes in place on the ground when the view moves.
            strokeDashoffset={box.x}
          />
          {view.ground &&
            marks.map((x) => (
              <line
                key={x - shift}
                className="ground-mark"
                x1={x}
                x2={x - 10}
                y1={2}
                y2={22}
                strokeWidth={2 * px}
              />
            ))}
          <Drawing
            node={drawing.node}
            prefix={prefix}
            art={{ sources: parts, colors, patterns }}
          />
          {view.bones && (
            <g className="bones">
              {drawing.rigOutline.bones.map((chain, i) => (
                <polyline
                  key={i}
                  points={chain.map((p) => `${p.x},${p.y}`).join(' ')}
                  strokeWidth={2 * px}
                />
              ))}
              {drawing.rigOutline.pivots.map((j) => (
                <circle
                  key={j.name}
                  cx={j.at.x}
                  cy={j.at.y}
                  r={3.5 * px}
                  strokeWidth={1.6 * px}
                >
                  <title>{j.name}</title>
                </circle>
              ))}
            </g>
          )}
          {overlay?.(px, box)}
        </svg>
      )}
    </div>
  );
}
