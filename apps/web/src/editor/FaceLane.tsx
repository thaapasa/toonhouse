// The face lane of an actor on the timeline: a bar for each talk span from its
// start to its end. A tap on a span selects it, a drag moves it, and a drag on
// the mark at its end changes its length. A tap on a mark moves the playhead
// there. The bubbles that make the actor talk show only in the bubble lane.
import type { TalkSpan } from '@toonhouse/model';

import { TalkIcon } from '../components/icons.tsx';
import { useI18n } from '../i18n/index.tsx';
import type { BlockDrag } from './blockEdit.ts';
import type { FaceSelection } from './faceEdit.ts';
import type { EditRun } from './history.ts';
import type { PinchCount } from './pointer.ts';
import { formatTime } from './timelineMath.ts';
import { useLaneDrag } from './useLaneDrag.ts';

/** The height of one line of the face lane, in CSS pixels. */
export const FACE_LINE = 24;

interface Grip {
  span: TalkSpan;
  part: BlockDrag;
  /** Where the dragged part is when the drag starts. */
  t: number;
}

export function FaceLane(props: {
  actorId: string;
  talks: readonly TalkSpan[];
  pps: number;
  fps: number;
  selected: FaceSelection | null;
  onSelect(selection: FaceSelection, t: number): void;
  onSeek(t: number): void;
  onTalkDrag(id: string, part: BlockDrag, t: number, run: EditRun): void;
  onDragDone(): void;
  pinches: PinchCount;
  onCancel(run: EditRun): void;
}) {
  const { tr } = useI18n();
  const { pps, fps } = props;
  const frame = (t: number) => Math.round(t * fps) / fps;

  const drag = useLaneDrag<Grip>({
    pinches: props.pinches,
    onMove: (g, dx, run) =>
      props.onTalkDrag(
        g.span.id,
        g.part,
        Math.max(frame(g.t + dx / pps), 0),
        run,
      ),
    onTap: (g) => {
      if (g.part === 'block')
        props.onSelect(
          { actorId: props.actorId, kind: 'talk', id: g.span.id },
          g.span.t,
        );
    },
    onDone: props.onDragDone,
    onCancel: (_, run) => props.onCancel(run),
  });

  const isSelected = (kind: FaceSelection['kind'], id: string) =>
    props.selected?.actorId === props.actorId &&
    props.selected.kind === kind &&
    props.selected.id === id;

  return [...props.talks]
    .sort((a, b) => a.t - b.t)
    .map((s) => {
      const start = frame(s.t);
      const end = frame(s.t + s.length);
      return (
        <div key={s.id} className="bubble-bar-wrap">
          <button
            type="button"
            className="bubble-bar talk-bar"
            aria-pressed={isSelected('talk', s.id)}
            aria-label={tr('face.talkOnTimeline', {
              start: formatTime(start),
              end: formatTime(end),
            })}
            style={{ left: s.t * pps, width: Math.max(s.length * pps - 2, 6) }}
            onClick={drag.click()}
            {...drag.handlers({ span: s, part: 'block', t: s.t })}
          >
            <TalkIcon size={16} />
            {tr('face.talking')}
          </button>
          <button
            type="button"
            className="time-mark start bubble-mark"
            style={{ left: start * pps }}
            aria-label={tr('face.talkStart', { time: formatTime(start) })}
            title={formatTime(start)}
            onClick={drag.click(() => props.onSeek(start))}
            {...drag.handlers({ span: s, part: 'block', t: s.t })}
          />
          <button
            type="button"
            className="time-mark end bubble-mark"
            style={{ left: end * pps }}
            aria-label={tr('face.talkEnd', { time: formatTime(end) })}
            title={formatTime(end)}
            onClick={drag.click(() => props.onSeek(end))}
            {...drag.handlers({ span: s, part: 'end', t: s.t + s.length })}
          />
        </div>
      );
    });
}
