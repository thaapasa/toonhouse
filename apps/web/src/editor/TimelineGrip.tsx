// The grip on the top edge of the timeline. Dragging it up makes the timeline
// taller and the stage shorter. The editor puts it between the body of the
// editor and the timeline, and the grip measures both when a drag starts.
import { clamp } from '@toonhouse/renderer';
import { type PointerEvent, useRef } from 'react';

import { useI18n } from '../i18n/index.tsx';

/** The timeline keeps its header, the ruler and one row in sight. */
export const MIN_TIMELINE_HEIGHT = 112;
/**
 * The stage keeps a margin of 16 pixels around it, so with less than 32 pixels
 * of height it can't render at all. This leaves it a strip that still shows.
 */
export const MIN_STAGE_AREA_HEIGHT = 96;

export function TimelineGrip(props: {
  onHeight(height: number): void;
  /** The drag is done, and the height is the one to keep. */
  onDone(height: number): void;
}) {
  const { tr } = useI18n();
  const drag = useRef<{
    pointer: number;
    y: number;
    height: number;
    max: number;
    last: number;
  } | null>(null);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current) return;
    const grip = e.currentTarget.parentElement;
    const body = grip?.previousElementSibling;
    const timeline = grip?.nextElementSibling;
    if (!body || !timeline) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const height = timeline.getBoundingClientRect().height;
    const room = body.getBoundingClientRect().height - MIN_STAGE_AREA_HEIGHT;
    drag.current = {
      pointer: e.pointerId,
      y: e.clientY,
      height,
      max: Math.max(MIN_TIMELINE_HEIGHT, height + room),
      last: height,
    };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d?.pointer !== e.pointerId) return;
    d.last = clamp(d.height - (e.clientY - d.y), MIN_TIMELINE_HEIGHT, d.max);
    props.onHeight(d.last);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d?.pointer !== e.pointerId) return;
    drag.current = null;
    props.onDone(d.last);
  };

  return (
    <div className="timeline-grip">
      <div
        className="timeline-grip-handle"
        role="separator"
        aria-orientation="horizontal"
        aria-label={tr('editor.timelineHeight')}
        title={tr('editor.timelineHeight')}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
    </div>
  );
}
