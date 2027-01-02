// One cast member up close in the cast view: the clips to play on the left,
// the drawing in the middle, and the settings on the right.
//
// The clip, the direction and the expression are only for looking. They live
// here and go away with the view.
import { Link } from '@tanstack/react-router';
import { CONTENT_LIMITS } from '@toonhouse/api';
import {
  type CartoonContent,
  type CastMember,
  type Clip,
  type ClipId,
  EXPRESSION_KINDS,
  type ExpressionKind,
} from '@toonhouse/model';
import {
  clipsFor,
  FPS,
  fullExpression,
  fullSettings,
  RESTING_FACE,
} from '@toonhouse/renderer';
import { usePlayback } from '@toonhouse/stage';
import {
  type ComponentProps,
  type CSSProperties,
  useRef,
  useState,
} from 'react';

import {
  BackIcon,
  ChevronRightIcon,
  DeleteIcon,
  ExpressionIcon,
  PlayIcon,
  StopIcon,
} from '../components/icons.tsx';
import { useI18n } from '../i18n/index.tsx';
import { pieceAsset, type RigAsset, rigAsset } from '../library/index.ts';
import { RemoveMemberDialog } from './CastDialogs.tsx';
import {
  castUsers,
  savedName,
  updateCastMember,
  withColor,
  withPiece,
  withScale,
} from './castEdit.ts';
import {
  CLOSE_UP_FLOOR,
  type CloseUpZoom,
  closeUpZoom,
  hasMotion,
  roundFrame,
  roundLength,
} from './closeUp.ts';
import type { EditRun } from './history.ts';
import { useNames } from './names.ts';
import { RigFigure } from './RigFigure.tsx';
import { SettingsFields } from './SettingsFields.tsx';
import { rigBox } from './stageView.ts';
import { useSize } from './useSize.ts';

type Edit = (fn: (c: CartoonContent) => CartoonContent, run?: EditRun) => void;

export function MemberView(props: {
  cartoonId: string;
  member: CastMember;
  content: CartoonContent;
  onEdit: Edit;
  onRemove(): void;
  /** The cast members beside this one in the line-up, if any. */
  previous: CastMember | undefined;
  next: CastMember | undefined;
  /**
   * The zoom of the line-up that the user opened the cast member from, in CSS
   * pixels for one rig pixel. The drawing grows from that size. Null if it
   * opened from elsewhere.
   */
  openFrom: number | null;
  onOpened(): void;
}) {
  const { cartoonId, member } = props;
  const { tr } = useI18n();
  const names = useNames();
  const [playing, setPlaying] = useState<ClipId | null>(null);
  const [facing, setFacing] = useState<1 | -1>(1);
  const [expression, setExpression] = useState<ExpressionKind>('neutral');
  const [confirming, setConfirming] = useState(false);
  const asset = rigAsset(member.asset);
  const clips = asset && hasMotion(asset.rig) ? clipsFor(asset.rig.kind) : [];
  const users = castUsers(props.content, member.id);
  // The letters typed into the name are one undo step.
  const run = useRef<EditRun | null>(null);
  const edit = (fn: (m: CastMember) => CastMember, r?: EditRun) =>
    props.onEdit((c) => updateCastMember(c, member.id, fn), r);

  const arrow = (to: CastMember | undefined, side: 'previous' | 'next') =>
    to && (
      <Link
        to="/cartoons/$cartoonId/edit/cast/$memberId"
        params={{ cartoonId, memberId: to.id }}
        className={`close-up-arrow ${side}`}
        aria-label={tr(`castView.${side}`)}
        title={tr(`castView.${side}`)}
      >
        {side === 'next' ? (
          <ChevronRightIcon size={24} />
        ) : (
          <BackIcon size={24} />
        )}
      </Link>
    );

  return (
    <div className="member-view">
      <nav className="clip-list">
        <Link
          to="/cartoons/$cartoonId/edit/cast"
          params={{ cartoonId }}
          className="whole-cast"
        >
          <BackIcon />
          {tr('castView.all')}
        </Link>
        {clips.length > 0 && <h2>{tr('castView.clips')}</h2>}
        {clips.map(({ id }) => {
          const on = id === playing;
          const name = names.clip(id);
          return (
            <button
              key={id}
              type="button"
              className={on ? 'clip-row playing' : 'clip-row'}
              aria-label={tr(on ? 'castView.stop' : 'castView.play', { name })}
              onClick={() => setPlaying(on ? null : id)}
            >
              {on ? <StopIcon /> : <PlayIcon size={16} />}
              {name}
            </button>
          );
        })}
      </nav>

      <div className="close-up">
        <div
          className="cast-floor"
          style={{ top: `calc(100% - ${CLOSE_UP_FLOOR}px)` }}
        />
        {asset && (
          <>
            <CloseUp
              member={member}
              asset={asset}
              clip={clips.find((c) => c.id === playing)}
              facing={facing}
              expression={expression}
              openFrom={props.openFrom}
              onOpened={props.onOpened}
            />
            <div
              className="action-bar close-up-bar"
              role="toolbar"
              aria-label={names.member(member)}
            >
              <div className="segmented kinds">
                <button
                  type="button"
                  aria-pressed={facing === -1}
                  onClick={() => setFacing(-1)}
                >
                  {tr('properties.left')}
                </button>
                <button
                  type="button"
                  aria-pressed={facing === 1}
                  onClick={() => setFacing(1)}
                >
                  {tr('properties.right')}
                </button>
              </div>
              {asset.kind === 'character' && (
                <>
                  <div className="divider" />
                  {EXPRESSION_KINDS.map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      className="bar-button"
                      aria-pressed={kind === expression}
                      aria-label={tr(`expression.${kind}`)}
                      title={tr(`expression.${kind}`)}
                      onClick={() => setExpression(kind)}
                    >
                      <ExpressionIcon kind={kind} size={26} />
                    </button>
                  ))}
                </>
              )}
            </div>
          </>
        )}
        {arrow(props.previous, 'previous')}
        {arrow(props.next, 'next')}
      </div>

      <section className="member-settings" aria-label={tr('settings.title')}>
        <div className="member-fields">
          <label className="field">
            <span>{tr('cast.name')}</span>
            <input
              value={member.name}
              maxLength={CONTENT_LIMITS.castName}
              onChange={(e) => {
                const text = savedName(e.target.value);
                run.current ??= {};
                edit((m) => ({ ...m, name: text }), run.current);
              }}
              onBlur={() => {
                run.current = null;
              }}
            />
          </label>
          <p className="muted small">
            {tr('cast.madeFrom', { name: names.asset(member.asset) })}
            {' · '}
            {tr('cast.users', { n: users })}
          </p>
          {asset && (
            <>
              <SettingsFields
                asset={asset}
                prefix={`member-${member.id}`}
                settings={fullSettings(member.settings)}
                onScale={(v) =>
                  edit((m) => ({ ...m, settings: withScale(m.settings, v) }))
                }
                onColor={(setting, preset) =>
                  edit((m) => ({
                    ...m,
                    settings: withColor(m.settings, setting, preset),
                  }))
                }
                onPiece={(setting, option) =>
                  edit((m) => ({
                    ...m,
                    settings: withPiece(m.settings, setting, option),
                  }))
                }
              />
              <p className="muted small">{tr('settings.memberHint')}</p>
            </>
          )}
        </div>
        <div className="member-foot">
          <button
            type="button"
            className="button remove-member"
            onClick={() => (users > 0 ? setConfirming(true) : props.onRemove())}
          >
            <DeleteIcon />
            {tr('cast.remove')}
          </button>
        </div>
      </section>
      {confirming && (
        <RemoveMemberDialog
          name={names.member(member)}
          users={users}
          onRemove={props.onRemove}
          onClose={() => setConfirming(false)}
        />
      )}
    </div>
  );
}

/** The drawing of the cast member, large, on the ground line. */
function CloseUp(props: {
  member: CastMember;
  asset: RigAsset;
  /** The clip that plays, if any. */
  clip: Clip | undefined;
  facing: 1 | -1;
  expression: ExpressionKind;
  openFrom: number | null;
  onOpened(): void;
}) {
  const { member, asset, clip, facing, openFrom } = props;
  const [ref, size] = useSize<HTMLDivElement>();
  const [kept, setKept] = useState<CloseUpZoom | null>(null);
  const { scale, pieces } = fullSettings(member.settings);
  const box = rigBox(pieceAsset(asset, pieces).rig);

  let drawing = null;
  if (box && size.width > 0) {
    const sized = {
      x: box.x * scale,
      y: box.y * scale,
      width: box.width * scale,
      height: box.height * scale,
    };
    const now = closeUpZoom(kept, sized, size);
    if (now !== kept) setKept(now);
    const s = now.zoom * scale;
    const ground = size.height - CLOSE_UP_FLOOR;
    // The middle of the box, so that a turn doesn't move the character aside.
    const x = size.width / 2 - facing * (box.x + box.width / 2) * s;
    const figure = {
      asset,
      colors: member.settings.colors,
      pieces: member.settings.pieces,
      prefix: `close-up-${member.id}`,
      facing,
      face: {
        ...RESTING_FACE,
        expression: fullExpression({ kind: props.expression }),
      },
    };
    drawing = (
      <svg
        className={openFrom === null ? undefined : 'opening'}
        style={
          {
            transformOrigin: `50% ${ground}px`,
            '--open-from': (openFrom ?? 0) / now.zoom,
          } as CSSProperties
        }
        onAnimationEnd={props.onOpened}
        width={size.width}
        height={size.height}
        aria-hidden
      >
        <g transform={`translate(${x} ${ground}) scale(${s})`}>
          {clip ? (
            <PlayingFigure key={clip.id} clip={clip} {...figure} />
          ) : (
            <RigFigure {...figure} />
          )}
        </g>
      </svg>
    );
  }
  return (
    <div className="close-up-figure" ref={ref}>
      {drawing}
    </div>
  );
}

/**
 * The figure while a clip plays, in place. It is a component of its own with
 * the clip as its key, so that a new clip starts from the beginning, and only
 * the figure renders on each frame.
 */
function PlayingFigure({
  clip,
  ...figure
}: { clip: Clip } & ComponentProps<typeof RigFigure>) {
  const { t } = usePlayback({
    duration: roundLength(clip),
    fps: FPS,
    loop: true,
    speed: 1,
  });
  return <RigFigure {...figure} frame={roundFrame(clip, t)} />;
}
