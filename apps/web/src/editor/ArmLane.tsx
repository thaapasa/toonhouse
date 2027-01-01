// The hand lane of an actor on the timeline: a bar for each prop that the
// actor holds and for each wave, with a line for each hand. Drag a bar to move
// it and its end mark to change its length.
import type { ArmAction, Hand } from '@toonhouse/model';
import type { Hold } from '@toonhouse/renderer';

import { HoldIcon, WaveIcon } from '../components/icons.tsx';
import { useI18n } from '../i18n/index.tsx';
import type { ArmSelection } from './armEdit.ts';
import type { BlockDrag } from './blockEdit.ts';
import type { EditRun } from './history.ts';
import type { PinchCount } from './pointer.ts';
import { formatTime } from './timelineMath.ts';
import { useLaneDrag } from './useLaneDrag.ts';

/** The height of a line in the hand lane, in CSS pixels. */
export const ARM_LINE = 24;

interface Grip {
  arm: ArmAction;
  part: BlockDrag;
  /** Where the dragged part is when the drag starts. */
  t: number;
}

const LINES: readonly { type: ArmAction['type']; hand: Hand }[] = [
  { type: 'hold', hand: 'near' },
  { type: 'hold', hand: 'far' },
  { type: 'wave', hand: 'near' },
  { type: 'wave', hand: 'far' },
];

/** The lines that the hand lane needs, from the top. */
export const armLines = (arms: readonly ArmAction[]) =>
  LINES.filter((l) => arms.some((a) => a.type === l.type && a.hand === l.hand));

export function ArmLane(props: {
  actorId: string;
  arms: readonly ArmAction[];
  /** The holds of the scene, which know when another hand ends a hold. */
  holds: readonly Hold[];
  /** The names of the actors, for the props. */
  names: ReadonlyMap<string, string>;
  duration: number;
  pps: number;
  fps: number;
  selected: ArmSelection | null;
  onSelect(selection: ArmSelection, t: number): void;
  onSeek(t: number): void;
  onDrag(id: string, part: BlockDrag, t: number, run: EditRun): void;
  onDragDone(): void;
  pinches: PinchCount;
  onCancel(run: EditRun): void;
}) {
  const { tr } = useI18n();
  const { pps, fps, actorId } = props;
  const frame = (t: number) => Math.round(t * fps) / fps;
  const drag = useLaneDrag<Grip>({
    pinches: props.pinches,
    onMove: (g, dx, run) =>
      props.onDrag(g.arm.id, g.part, Math.max(frame(g.t + dx / pps), 0), run),
    onTap: (g) => {
      if (g.part === 'block')
        props.onSelect({ actorId, id: g.arm.id }, g.arm.t);
    },
    onDone: props.onDragDone,
    onCancel: (_, run) => props.onCancel(run),
  });
  const lines = armLines(props.arms);
  return [...props.arms]
    .sort((a, b) => a.t - b.t)
    .map((arm) => {
      const hold = props.holds.find(
        (h) => h.holder.id === actorId && h.action.id === arm.id,
      );
      const own = arm.length === undefined ? Infinity : arm.t + arm.length;
      const stop = Math.min(hold?.end ?? own, own);
      const end = frame(Math.min(stop, Math.max(props.duration, arm.t + 0.1)));
      const start = frame(arm.t);
      const name =
        arm.type === 'hold'
          ? (props.names.get(arm.prop) ?? tr('hands.missing'))
          : tr('hands.waving');
      const line = lines.findIndex(
        (l) => l.type === arm.type && l.hand === arm.hand,
      );
      return (
        <div
          key={arm.id}
          className="bubble-bar-wrap"
          style={{ top: line * ARM_LINE }}
        >
          <button
            type="button"
            className="bubble-bar arm-bar"
            aria-pressed={
              props.selected?.actorId === actorId &&
              props.selected.id === arm.id
            }
            aria-label={tr('hands.onTimeline', {
              name,
              start: formatTime(start),
              end: formatTime(end),
            })}
            style={{
              left: arm.t * pps,
              width: Math.max((end - arm.t) * pps - 2, 6),
            }}
            onClick={drag.click()}
            {...drag.handlers({ arm, part: 'block', t: arm.t })}
          >
            {arm.type === 'hold' ? (
              <HoldIcon size={16} />
            ) : (
              <WaveIcon size={16} />
            )}
            {name}
          </button>
          <button
            type="button"
            className="time-mark start bubble-mark"
            style={{ left: start * pps }}
            aria-label={tr('hands.start', { name, time: formatTime(start) })}
            title={formatTime(start)}
            onClick={drag.click(() => props.onSeek(start))}
            {...drag.handlers({ arm, part: 'block', t: arm.t })}
          />
          <button
            type="button"
            className="time-mark end bubble-mark"
            style={{ left: end * pps }}
            aria-label={tr('hands.end', { name, time: formatTime(end) })}
            title={formatTime(end)}
            onClick={drag.click(() => props.onSeek(end))}
            {...drag.handlers({ arm, part: 'end', t: end })}
          />
        </div>
      );
    });
}
