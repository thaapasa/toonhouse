// The time bar floats over the bottom of the stage while the timeline is
// hidden. Its knob moves the playhead across the whole scene, and its button
// opens the timeline again.
import { ChevronUpIcon } from '../components/icons.tsx';
import { Scrubber } from '../components/Scrubber.tsx';
import { useI18n } from '../i18n/index.tsx';
import { formatTime } from './timelineMath.ts';

export function TimeBar(props: {
  t: number;
  duration: number;
  playing: boolean;
  /** The properties pane floats on the right, so the bar ends before it. */
  besidePane: boolean;
  onSeek(t: number): void;
  onPlay(playing: boolean): void;
  onShow(): void;
}) {
  const { tr } = useI18n();
  return (
    <div className={props.besidePane ? 'time-bar beside-pane' : 'time-bar'}>
      <button
        type="button"
        className="button"
        title={tr('editor.showTimeline')}
        onClick={props.onShow}
      >
        <ChevronUpIcon />
        {tr('editor.timeline')}
      </button>
      {/* The arrow keys of the editor already step the frames. */}
      <Scrubber
        t={props.t}
        duration={props.duration}
        playing={props.playing}
        label="editor.timeBar"
        valueText={`${formatTime(props.t)} / ${formatTime(props.duration)}`}
        onSeek={props.onSeek}
        onPlay={props.onPlay}
      />
    </div>
  );
}
