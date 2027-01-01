import type { Pt } from '@toonhouse/model';
import {
  type PointerEvent,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from 'react';

import { panBy, type PanZoom, zoomAround } from '../panZoom.ts';

/**
 * Zooms a view with the wheel and pans it with a drag. Gives the props for the
 * SVG that fills the viewport. `unit` is the size of the drawing in screen
 * pixels at the zoom 1.
 */
export function usePanZoom(
  panZoom: PanZoom,
  onPanZoom: (panZoom: PanZoom) => void,
  unit: number,
) {
  const ref = useRef<SVGSVGElement>(null);
  // The view after the latest event, which can come before the next render.
  const latest = useRef(panZoom);
  useLayoutEffect(() => {
    latest.current = panZoom;
  });
  const drag = useRef<{ pointerId: number; at: Pt } | null>(null);

  const set = (next: PanZoom) => {
    latest.current = next;
    onPanZoom(next);
  };

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    // On a Mac, a click with Ctrl opens the menu, and its `pointerup` is lost.
    if (e.button !== 0 || e.ctrlKey || drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      pointerId: e.pointerId,
      at: { x: e.clientX, y: e.clientY },
    };
  };
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (d?.pointerId !== e.pointerId) return;
    // The `pointerup` was lost.
    if (e.buttons === 0) {
      drag.current = null;
      return;
    }
    const at = { x: e.clientX, y: e.clientY };
    set(panBy(latest.current, { x: at.x - d.at.x, y: at.y - d.at.y }, unit));
    d.at = at;
  };
  const end = (e: PointerEvent<SVGSVGElement>) => {
    if (drag.current?.pointerId === e.pointerId) drag.current = null;
  };

  // React adds wheel listeners as passive, so they can't stop the page from
  // zooming.
  const onWheel = useEffectEvent((e: WheelEvent) => {
    e.preventDefault();
    const r = ref.current!.getBoundingClientRect();
    const at = {
      x: e.clientX - r.left - r.width / 2,
      y: e.clientY - r.top - r.height / 2,
    };
    // Browsers send a trackpad pinch as a wheel with the Ctrl key, and its
    // steps are much smaller than those of a wheel.
    const speed = e.ctrlKey ? 0.01 : 0.002;
    const { zoom } = latest.current;
    set(
      zoomAround(latest.current, zoom * Math.exp(-e.deltaY * speed), at, unit),
    );
  });
  // The SVG appears when the viewport gets its size, and `unit` with it.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [unit]);

  return {
    ref,
    onPointerDown,
    onPointerMove,
    onPointerUp: end,
    onPointerCancel: end,
  };
}
