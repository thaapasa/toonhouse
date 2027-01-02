// Zooms and pans a stage with the mouse wheel, a trackpad or two fingers. See
// `stageView.ts` for the math. The stage calls the pinch handlers from its own
// pointer handlers, because a pinch ends what the first finger did.
import type { Pt } from '@toonhouse/model';
import { clamp } from '@toonhouse/renderer';
import {
  type PointerEvent,
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from 'react';

import { clientPoint } from './pointer.ts';
import {
  clampView,
  moveView,
  type StageArea,
  type StageView,
  wheelAction,
} from './stageView.ts';

/** How much a pixel of mouse wheel zooms. */
const WHEEL_ZOOM = 0.002;
/** How much a pixel of a pinch on a trackpad zooms. */
const PINCH_ZOOM = 0.01;

/** Two fingers that zoom and pan the view. */
interface Pinch {
  ids: [number, number];
  /** The middle point of the fingers and how far apart they were at first. */
  mid: Pt;
  span: number;
  view: StageView;
}

const middle = (a: Pt, b: Pt): Pt => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

export function useStageZoom(props: {
  /** The stage element, which also takes the wheel. */
  ref: RefObject<HTMLElement | null>;
  area: StageArea;
  /** The view that the stage shows. */
  view: StageView;
  onView(view: StageView): void;
  /** A second finger started a pinch. Ends what the first finger did. */
  onPinch(): void;
}) {
  const { ref, area } = props;
  // The touches on the stage, in client pixels, for a pinch.
  const touches = useRef(new Map<number, Pt>());
  const pinch = useRef<Pinch | null>(null);
  // Many wheel and pointer events can come before the next render, so the
  // view that they lead to is kept here until then.
  const liveView = useRef(props.view);
  useLayoutEffect(() => {
    liveView.current = props.view;
  });

  const changeView = (fn: (v: StageView) => StageView) => {
    const next = clampView(area, fn(liveView.current));
    liveView.current = next;
    props.onView(next);
  };
  const width = () => ref.current?.getBoundingClientRect().width ?? 0;
  /** A point in client pixels, from the top left corner of the stage. */
  const local = (p: Pt): Pt => {
    const r = ref.current?.getBoundingClientRect();
    return r ? { x: p.x - r.left, y: p.y - r.top } : p;
  };
  /** The view after a drag from `from` to `to`, which started at `view`. */
  const pan = (view: StageView, from: Pt, to: Pt) =>
    changeView(() => moveView(area, view, from, to, 1, width()));

  /** Returns whether a pinch is on, so that the stage ignores the pointer. */
  const pinchDown = (e: PointerEvent): boolean => {
    if (e.pointerType === 'touch') {
      touches.current.set(e.pointerId, clientPoint(e));
      if (touches.current.size === 2 && !pinch.current) {
        const [a, b] = [...touches.current.entries()];
        e.currentTarget.setPointerCapture(e.pointerId);
        props.onPinch();
        pinch.current = {
          ids: [a![0], b![0]],
          mid: middle(a![1], b![1]),
          span: Math.hypot(a![1].x - b![1].x, a![1].y - b![1].y),
          view: liveView.current,
        };
      }
    }
    return pinch.current !== null;
  };

  /** Returns whether the pointer belongs to a pinch. */
  const pinchMove = (e: PointerEvent): boolean => {
    if (touches.current.has(e.pointerId))
      touches.current.set(e.pointerId, clientPoint(e));
    const p = pinch.current;
    if (!p?.ids.includes(e.pointerId)) return false;
    const a = touches.current.get(p.ids[0]);
    const b = touches.current.get(p.ids[1]);
    if (!a || !b) return true;
    const span = Math.hypot(a.x - b.x, a.y - b.y);
    const ratio = p.span > 0 ? span / p.span : 1;
    changeView(() =>
      moveView(area, p.view, local(p.mid), local(middle(a, b)), ratio, width()),
    );
    return true;
  };

  const pinchUp = (e: PointerEvent) => {
    touches.current.delete(e.pointerId);
    // The finger that stays after a pinch does nothing until it lifts.
    if (pinch.current?.ids.includes(e.pointerId)) pinch.current = null;
  };

  const onWheel = useEffectEvent((e: WheelEvent) => {
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    const action = wheelAction({
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      deltaMode: e.deltaMode,
      deltaX: e.deltaX,
      deltaY: e.deltaY,
      // Not in the standard, but all browsers but Firefox have it.
      wheelDeltaY: (e as { wheelDeltaY?: number }).wheelDeltaY,
    });
    if (action === 'pan') {
      const d = { x: -e.deltaX * unit, y: -e.deltaY * unit };
      changeView((v) => moveView(area, v, { x: 0, y: 0 }, d, 1, width()));
    } else {
      const p = local(clientPoint(e));
      const d = clamp(e.deltaY * unit, -100, 100);
      const ratio = Math.exp(
        -d * (action === 'pinch' ? PINCH_ZOOM : WHEEL_ZOOM),
      );
      changeView((v) => moveView(area, v, p, p, ratio, width()));
    }
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // React adds wheel listeners as passive, and a passive listener can't stop
    // the page from scrolling or zooming.
    const wheel = (e: WheelEvent) => onWheel(e);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [ref]);

  // A hidden stage doesn't hear when its fingers lift.
  useEffect(() => {
    const down = touches.current;
    return () => {
      down.clear();
      pinch.current = null;
    };
  }, []);

  return {
    /** The view that the latest event led to, also before the next render. */
    currentView: () => liveView.current,
    changeView,
    local,
    pan,
    pinchDown,
    pinchMove,
    pinchUp,
  };
}
