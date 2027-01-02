// The line-up of the cast view: the whole cast side by side on one ground
// line. A tap selects a cast member and a double tap opens it. The user drags
// the handle of the selected one to change its size, or uses the bar below it.
//
// One finger pans and two fingers zoom, as do the mouse wheel and a trackpad.
// See `lineUp.ts` for the layout.
import type { CastMember, Pt } from '@toonhouse/model';
import type { Bounds } from '@toonhouse/renderer';
import { type MouseEvent, type PointerEvent, useRef } from 'react';

import { IconButton } from '../components/IconButton.tsx';
import {
  BiggerIcon,
  EditIcon,
  SmallerIcon,
  ZoomFitIcon,
} from '../components/icons.tsx';
import { useI18n } from '../i18n/index.tsx';
import type { EditRun } from './history.ts';
import {
  draggedScale,
  fitLineUp,
  layOut,
  lineUpArea,
  type LineUpItem,
  memberAt,
  type Pin,
} from './lineUp.ts';
import { useNames } from './names.ts';
import { clientPoint, DOUBLE_TAP, movedFar, released } from './pointer.ts';
import { RigFigure } from './RigFigure.tsx';
import { stepSize } from './sceneEdit.ts';
import { type StageView, viewRect } from './stageView.ts';
import { useSize } from './useSize.ts';
import { useStageZoom } from './useStageZoom.ts';

/** The space beside the row, in CSS pixels. */
const MARGINS = { left: 56, right: 56 };
/** The same when the library panel covers the left side. */
const MARGINS_BESIDE_PANEL = { left: 372, right: 40 };
/** How far the selection is from the drawing, in CSS pixels. */
const SELECTION = 8;
/** How far the selection goes below the ground line, in CSS pixels. */
const SELECTION_BELOW = 4;
/** The radius of the size handle and of its touch area, in CSS pixels. */
const HANDLE = 10;
const HANDLE_REACH = 22;
/** From the ground line to the names and to the bar, in CSS pixels. */
const NAME_TOP = 14;
const BAR_TOP = 44;
/** The smallest space between the bar and the edges, in CSS pixels. */
const BAR_MARGIN = 16;

/** What the line-up shows. The cast view keeps it while the line-up is away. */
export interface LineUpView {
  /**
   * The view that the user zoomed to or changed a size in, or null to fit the
   * whole cast. `key` is what it was made for: another cast or another size of
   * the screen makes the line-up fit again.
   */
  zoomed: { key: string; view: StageView } | null;
  pin: Pin | null;
}

/**
 * The box of the selection around a drawing. It ends at the ground line, above
 * the name, so it leaves out the shadow of the drawing. A prop that lies mostly
 * below its ground point, such as a rug, gets a box all around.
 */
function selectionBox(b: Bounds, unit: number): Bounds {
  const y = b.y - SELECTION * unit;
  const below = b.y + b.height;
  const bottom =
    below > b.height / 2 ? below + SELECTION * unit : SELECTION_BELOW * unit;
  return {
    x: b.x - SELECTION * unit,
    y,
    width: b.width + 2 * SELECTION * unit,
    height: bottom - y,
  };
}

type Gesture =
  | {
      type: 'resize';
      start: Pt;
      item: LineUpItem;
      /** The corner with the handle from the ground point, in CSS pixels. */
      corner: Pt;
      moved: boolean;
    }
  | { type: 'pan'; start: Pt; view: StageView; moved: boolean };

export function LineUp(props: {
  cast: readonly CastMember[];
  selected: string | null;
  onSelect(id: string | null): void;
  /** Opens a cast member from a line-up with the zoom `zoom`. */
  onOpen(id: string, zoom: number): void;
  onScale(id: string, scale: number, run?: EditRun): void;
  onRevert(run: EditRun): void;
  state: LineUpView;
  onState(state: LineUpView): void;
  /** Whether the library panel covers the left side. */
  besidePanel: boolean;
}) {
  const { cast, state, besidePanel } = props;
  const { tr, lang } = useI18n();
  const names = useNames();
  const [ref, size] = useSize<HTMLDivElement>();
  const [barRef, bar] = useSize<HTMLDivElement>();
  const gesture = useRef<{ pointer: number; g: Gesture } | null>(null);
  // Whether the pointer went up without moving, so that its click is a tap.
  const tapped = useRef(false);
  const lastTap = useRef<{ id: string; time: number } | null>(null);

  const items = layOut(cast, state.pin);
  const fit = fitLineUp(
    items,
    size,
    besidePanel ? MARGINS_BESIDE_PANEL : MARGINS,
  );
  const key = [
    size.width,
    size.height,
    besidePanel,
    ...cast.map((m) => m.id),
  ].join();
  const view = state.zoomed?.key === key ? state.zoomed.view : fit;
  const area = lineUpArea(fit, view, size);
  const { zoom } = view;
  const stage = useStageZoom({
    ref,
    area,
    view,
    onView: (v) => props.onState({ ...state, zoomed: { key, view: v } }),
    onPinch: () => {
      const first = gesture.current?.g;
      if (first?.type === 'resize' && first.moved) props.onRevert(first);
      gesture.current = null;
    },
  });
  const selected = items.find((i) => i.member.id === props.selected);

  /** Changes the size and keeps the ground point and the zoom still. */
  const resize = (item: LineUpItem, scale: number, run?: EditRun) => {
    const { id } = item.member;
    props.onState({ zoomed: { key, view }, pin: { id, x: item.x } });
    props.onScale(id, scale, run);
  };

  const down = (e: PointerEvent<SVGSVGElement>) => {
    tapped.current = false;
    const pinching = stage.pinchDown(e);
    if (gesture.current || pinching) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const start = clientPoint(e);
    const handle =
      e.target instanceof Element && e.target.closest('[data-handle]');
    gesture.current = {
      pointer: e.pointerId,
      g:
        handle && selected
          ? {
              type: 'resize',
              start,
              item: selected,
              corner: {
                x: (selected.box.x + selected.box.width - selected.x) * zoom,
                y: selected.box.y * zoom,
              },
              moved: false,
            }
          : { type: 'pan', start, view: stage.currentView(), moved: false },
    };
  };

  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (stage.pinchMove(e)) return;
    if (gesture.current?.pointer !== e.pointerId) return;
    if (released(e)) return up(e);
    const { g } = gesture.current;
    const p = clientPoint(e);
    if (!g.moved && !movedFar(g.start, p)) return;
    g.moved = true;
    if (g.type === 'pan') return stage.pan(g.view, g.start, p);
    const d = { x: p.x - g.start.x, y: p.y - g.start.y };
    resize(g.item, draggedScale(g.item.scale, g.corner, d), g);
  };

  /**
   * A tap waits for the click, the last event of a press. A change on
   * `pointerup` could put a button under the finger, and the click of the same
   * tap would press it.
   */
  const click = (e: MouseEvent) => {
    if (!tapped.current) return;
    tapped.current = false;
    const p = stage.local(clientPoint(e));
    const at = { x: view.x + p.x / zoom, y: view.y + p.y / zoom };
    const id = memberAt(items, at, zoom);
    const last = lastTap.current;
    lastTap.current = id === null ? null : { id, time: e.timeStamp };
    if (id !== null && last?.id === id && e.timeStamp - last.time < DOUBLE_TAP)
      props.onOpen(id, zoom);
    else props.onSelect(id);
  };

  const up = (e: PointerEvent<SVGSVGElement>) => {
    stage.pinchUp(e);
    if (gesture.current?.pointer !== e.pointerId) return;
    const { g } = gesture.current;
    gesture.current = null;
    tapped.current = e.type === 'pointerup' && !g.moved;
  };

  const rect = viewRect(area, view);
  const ground = -view.y * zoom;
  /** From the line-up to the element, in CSS pixels. */
  const left = (x: number) => (x - view.x) * zoom;
  const unit = 1 / zoom;
  const gap =
    items.length > 1
      ? items[1]!.box.x - items[0]!.box.x - items[0]!.box.width
      : Infinity;
  const middleOf = ({ box }: LineUpItem) => left(box.x + box.width / 2);
  const percent = new Intl.NumberFormat(lang === 'fi' ? 'fi-FI' : 'en-GB', {
    style: 'percent',
    maximumFractionDigits: 1,
    useGrouping: false,
  });
  const stepTo = (item: LineUpItem, step: 1 | -1) => {
    const next = stepSize(item.scale, step);
    return next === item.scale ? undefined : () => resize(item, next);
  };
  const selection = selected && selectionBox(selected.box, unit);
  const within = (v: number, max: number) =>
    Math.max(Math.min(v, max - BAR_MARGIN), BAR_MARGIN);

  return (
    <div className="line-up" ref={ref}>
      {size.width > 0 && (
        <>
          <div className="cast-floor" style={{ top: ground }} />
          <svg
            className="stage-svg"
            viewBox={`${rect.x} ${rect.y} ${rect.width} ${rect.height}`}
            onPointerDown={down}
            onMouseDown={(e) => {
              // Stops the scrolling that the wheel button starts in the browser.
              if (e.button === 1) e.preventDefault();
            }}
            onClick={click}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onLostPointerCapture={up}
          >
            {items.map(({ member, asset, scale, x, box }) =>
              asset ? (
                <g
                  key={member.id}
                  data-member={member.id}
                  transform={`translate(${x} 0) scale(${scale})`}
                >
                  <RigFigure
                    asset={asset}
                    colors={member.settings.colors}
                    pieces={member.settings.pieces}
                    prefix={`lineup-${member.id}`}
                  />
                </g>
              ) : (
                <rect
                  key={member.id}
                  data-member={member.id}
                  className="missing-member"
                  {...box}
                  strokeWidth={2 * unit}
                  strokeDasharray={`${6 * unit} ${5 * unit}`}
                />
              ),
            )}
            {selection && (
              <>
                <rect
                  className="selection-box"
                  {...selection}
                  rx={6 * unit}
                  strokeWidth={2 * unit}
                  strokeDasharray={`${6 * unit} ${5 * unit}`}
                />
                <g
                  data-handle
                  className="size-handle"
                  transform={`translate(${selection.x + selection.width} ${selection.y}) scale(${unit})`}
                >
                  <title>{tr('castView.resize')}</title>
                  <circle className="reach" r={HANDLE_REACH} />
                  <circle r={HANDLE} />
                </g>
              </>
            )}
          </svg>
          {items.map((item) => (
            <span
              key={item.member.id}
              className={
                item === selected ? 'line-up-name selected' : 'line-up-name'
              }
              style={{
                left: middleOf(item),
                top: ground + NAME_TOP,
                maxWidth: (item.box.width + gap) * zoom,
              }}
            >
              {names.member(item.member)}
            </span>
          ))}
        </>
      )}
      {/* Always there, so that its size is measured when it gets content. */}
      <div
        ref={barRef}
        className="line-up-bar"
        hidden={!selected}
        style={
          selected && {
            left: within(
              middleOf(selected) - bar.width / 2,
              size.width - bar.width,
            ),
            top: within(ground + BAR_TOP, size.height - bar.height),
          }
        }
      >
        {selected && (
          <div
            className="action-bar"
            role="toolbar"
            aria-label={names.member(selected.member)}
          >
            <IconButton
              className="bar-button"
              label="editor.smaller"
              onClick={stepTo(selected, -1)}
            >
              <SmallerIcon />
            </IconButton>
            <span className="bar-percent">
              {percent.format(selected.scale)}
            </span>
            <IconButton
              className="bar-button"
              label="editor.bigger"
              onClick={stepTo(selected, 1)}
            >
              <BiggerIcon />
            </IconButton>
            <div className="divider" />
            <button
              type="button"
              className="action-button"
              onClick={() => props.onOpen(selected.member.id, zoom)}
            >
              <EditIcon size={18} />
              {tr('cast.editMember')}
            </button>
          </div>
        )}
      </div>
      <IconButton
        label="castView.showAll"
        className="floating-button show-all"
        onClick={() => props.onState({ ...state, zoomed: null })}
      >
        <ZoomFitIcon />
      </IconButton>
    </div>
  );
}
