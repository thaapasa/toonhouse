// A slider for a position in time: the scrubber of the player and the time bar
// of the editor. The whole height takes a finger, though the track is thin.
import { clamp, FPS } from '@toonhouse/renderer';
import { type KeyboardEvent, type PointerEvent, useRef } from 'react';

import { type TextKey, useI18n } from '../i18n/index.tsx';

/**
 * Dragging the knob pauses the playback, and the playback goes on when the
 * finger lifts, if it was playing.
 */
export function Scrubber(props: {
  t: number;
  duration: number;
  playing: boolean;
  label: TextKey;
  valueText: string;
  /**
   * How far the arrow keys move, in seconds. Without it, the slider leaves the
   * keys to the page.
   */
  keyStep?: number;
  className?: string;
  onSeek(t: number): void;
  onPlay(playing: boolean): void;
}) {
  const { t, duration, keyStep } = props;
  const { tr } = useI18n();
  const drag = useRef<{ pointer: number; resume: boolean } | null>(null);
  const share = duration > 0 ? Math.min(t / duration, 1) : 0;

  const timeAt = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = clamp((e.clientX - r.left) / r.width, 0, 1);
    return Math.round(x * duration * FPS) / FPS;
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current || duration === 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { pointer: e.pointerId, resume: props.playing };
    props.onSeek(timeAt(e));
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointer === e.pointerId) props.onSeek(timeAt(e));
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointer !== e.pointerId) return;
    const { resume } = drag.current;
    drag.current = null;
    if (resume && t < duration) props.onPlay(true);
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!keyStep) return;
    const step =
      e.key === 'ArrowRight' ? keyStep : e.key === 'ArrowLeft' ? -keyStep : 0;
    if (e.key === 'Home') props.onSeek(0);
    else if (e.key === 'End') props.onSeek(duration);
    else if (step) props.onSeek(t + step);
    else return;
    e.preventDefault();
  };

  return (
    <div
      className={['scrubber', props.className].filter(Boolean).join(' ')}
      role="slider"
      tabIndex={0}
      aria-label={tr(props.label)}
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(t)}
      aria-valuetext={props.valueText}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
    >
      <div className="scrubber-track">
        <div className="scrubber-fill" style={{ width: `${share * 100}%` }} />
        <div className="scrubber-thumb" style={{ left: `${share * 100}%` }} />
      </div>
    </div>
  );
}
