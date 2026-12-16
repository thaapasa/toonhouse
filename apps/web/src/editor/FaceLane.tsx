// The face lane of an actor on the timeline: a bar for each talk span from its
// start to its end, and a time mark with the name of each expression on a
// line of its own. A tap on a span or an expression selects it, a drag moves
// it, and a drag on the mark at the end of a span changes its length. A tap
// on the start or the end mark of a span moves the playhead there. The
// bubbles that make the actor talk show only in the bubble lane.
import type { Expression, TalkSpan } from '@toonhouse/model';
import { sortedExpressions, strengthOf } from '@toonhouse/renderer';

import { ExpressionIcon, TalkIcon } from '../components/icons.tsx';
import { useI18n } from '../i18n/index.tsx';
import type { BlockDrag } from './blockEdit.ts';
import type { FaceSelection } from './faceEdit.ts';
import type { EditRun } from './history.ts';
import type { PinchCount } from './pointer.ts';
import { formatTime } from './timelineMath.ts';
import { useLaneDrag } from './useLaneDrag.ts';

/** The height of one line of the face lane, in CSS pixels. */
export const FACE_LINE = 24;

type Grip =
  | {
      span: TalkSpan;
      part: BlockDrag;
      /** Where the dragged part is when the drag starts. */
      t: number;
    }
  | { mark: Expression; t: number };

/** How many lines the face lane of an actor needs. */
export const faceLines = (
  talks: readonly TalkSpan[],
  expressions: readonly Expression[],
) => (talks.length ? 1 : 0) + (expressions.length ? 1 : 0);

export function FaceLane(props: {
  actorId: string;
  talks: readonly TalkSpan[];
  expressions: readonly Expression[];
  pps: number;
  fps: number;
  selected: FaceSelection | null;
  onSelect(selection: FaceSelection, t: number): void;
  onSeek(t: number): void;
  onTalkDrag(id: string, part: BlockDrag, t: number, run: EditRun): void;
  onExpressionDrag(id: string, t: number, run: EditRun): void;
  onDragDone(): void;
  pinches: PinchCount;
  onCancel(run: EditRun): void;
}) {
  const { tr } = useI18n();
  const { pps, fps } = props;
  const frame = (t: number) => Math.round(t * fps) / fps;

  const drag = useLaneDrag<Grip>({
    pinches: props.pinches,
    onMove: (g, dx, run) => {
      const t = Math.max(frame(g.t + dx / pps), 0);
      if ('mark' in g) props.onExpressionDrag(g.mark.id, t, run);
      else props.onTalkDrag(g.span.id, g.part, t, run);
    },
    onTap: (g) => {
      if ('mark' in g)
        props.onSelect(
          { actorId: props.actorId, kind: 'expression', id: g.mark.id },
          g.mark.t,
        );
      else if (g.part === 'block')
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

  const talkBars = [...props.talks]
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

  const marks = sortedExpressions(props.expressions);
  const top = props.talks.length ? FACE_LINE : 0;
  const expressionMarks = marks.map((e, i) => {
    const next = marks[i + 1];
    const name = tr(`expression.${e.kind}`);
    const strength = Math.round(strengthOf(e) * 100);
    const label =
      strength !== 100 && e.kind !== 'neutral' ? `${name} ${strength} %` : name;
    const at = frame(e.t);
    return (
      <div key={e.id} className="bubble-bar-wrap" style={{ top }}>
        {/* The name is a bigger target for a finger than the mark. */}
        <button
          type="button"
          className="expression-label"
          aria-pressed={isSelected('expression', e.id)}
          tabIndex={-1}
          aria-hidden
          style={{
            left: e.t * pps + 6,
            maxWidth: next ? Math.max((next.t - e.t) * pps - 8, 0) : undefined,
          }}
          onClick={drag.click()}
          {...drag.handlers({ mark: e, t: e.t })}
        >
          <ExpressionIcon kind={e.kind} size={14} />
          {label}
        </button>
        <button
          type="button"
          className="time-mark start expression-mark"
          aria-pressed={isSelected('expression', e.id)}
          style={{ left: at * pps }}
          aria-label={tr('face.expressionOnTimeline', {
            name: label,
            time: formatTime(at),
          })}
          title={`${label} ${formatTime(at)}`}
          onClick={drag.click()}
          {...drag.handlers({ mark: e, t: e.t })}
        />
      </div>
    );
  });

  return [...talkBars, ...expressionMarks];
}
