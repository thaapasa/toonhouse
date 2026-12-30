// The toolbar of the selected actor: a button for each of its clips, which
// starts the clip at the current time, and the tools for the actor.
import {
  type Clip,
  type ClipId,
  EXPRESSION_KINDS,
  type ExpressionKind,
} from '@toonhouse/model';

import { IconButton } from '../components/IconButton.tsx';
import {
  AddPointIcon,
  BiggerIcon,
  CameraJumpIcon,
  CameraMoveIcon,
  CloseIcon,
  DeleteIcon,
  EditIcon,
  ExpressionIcon,
  GiveIcon,
  HoldIcon,
  LookIcon,
  PickUpIcon,
  PlusIcon,
  PutDownIcon,
  RemoveActionIcon,
  RemovePointIcon,
  SmallerIcon,
  TalkIcon,
  TurnIcon,
  WaveIcon,
} from '../components/icons.tsx';
import { type TextKey, useI18n } from '../i18n/index.tsx';
import { CLIP_ICONS } from './clipIcons.tsx';
import { useNames } from './names.ts';

export interface ActorTools {
  onTurn(): void;
  onSmaller?: (() => void) | undefined;
  onBigger?: (() => void) | undefined;
  onRemove(): void;
}

/** The tools for the points of the selected walk. */
export interface WalkTools {
  /** Whether the next tap on the stage adds a point. */
  adding: boolean;
  /** Starts or stops adding. Left out when the path is full. */
  onAdd?: (() => void) | undefined;
  /** Removes the selected point. Left out when there is none to remove. */
  onRemovePoint?: (() => void) | undefined;
}

interface Props {
  clips: readonly Clip[];
  /** The clip that plays at the current time. */
  current: ClipId;
  onClip(clip: ClipId): void;
  /**
   * The face tools of a character. A prop has none. `onTalk` adds a talk
   * span at the current time, if one fits there.
   */
  face?:
    { onTalk?: (() => void) | undefined; onExpression(): void } | undefined;
  /** The button that turns the face to the camera, for the rigs that can. */
  look?: { on: boolean; onToggle(): void } | undefined;
  /** Opens the tools for the hands, for the characters that can hold. */
  onHands?: (() => void) | undefined;
  /** Puts down the prop, if an actor holds it. */
  onPutDown?: { name: string; run(): void } | undefined;
  walk?: WalkTools | undefined;
  /** Removes the action selected on the timeline. */
  onRemoveAction?: (() => void) | undefined;
  actor?: ActorTools | undefined;
}

export function ActionBar(props: Props) {
  const { tr } = useI18n();
  const names = useNames();
  return (
    <div
      className="action-bar"
      role="toolbar"
      aria-label={tr('editor.actions')}
    >
      {props.clips.map((clip) => {
        const Icon = CLIP_ICONS[clip.id];
        const label = names.clip(clip.id);
        return (
          <button
            key={clip.id}
            type="button"
            className="bar-button"
            aria-pressed={props.current === clip.id}
            aria-label={label}
            title={label}
            onClick={() => props.onClip(clip.id)}
          >
            <Icon />
          </button>
        );
      })}
      {props.face && (
        <>
          <div className="divider" />
          <IconButton
            className="bar-button"
            label="face.addTalk"
            onClick={props.face.onTalk}
          >
            <TalkIcon />
          </IconButton>
          <IconButton
            className="bar-button"
            label="face.setExpression"
            onClick={props.face.onExpression}
          >
            <ExpressionIcon kind="happy" />
          </IconButton>
        </>
      )}
      {props.look && (
        <IconButton
          className="bar-button"
          label="face.lookAtCamera"
          pressed={props.look.on}
          onClick={props.look.onToggle}
        >
          <LookIcon />
        </IconButton>
      )}
      {props.onHands && (
        <IconButton
          className="bar-button"
          label="hands.title"
          onClick={props.onHands}
        >
          <HoldIcon />
        </IconButton>
      )}
      {props.onPutDown && (
        <IconButton
          className="bar-button"
          label="hands.putDown"
          vars={{ name: props.onPutDown.name }}
          onClick={props.onPutDown.run}
        >
          <PutDownIcon />
        </IconButton>
      )}
      {props.walk && (
        <>
          <div className="divider" />
          <IconButton
            className="bar-button"
            label="editor.addPoint"
            pressed={props.walk.adding}
            onClick={props.walk.onAdd}
          >
            <AddPointIcon />
          </IconButton>
          <IconButton
            className="bar-button"
            label="editor.removePoint"
            onClick={props.walk.onRemovePoint}
          >
            <RemovePointIcon />
          </IconButton>
        </>
      )}
      {(props.actor || props.onRemoveAction) && <div className="divider" />}
      {props.onRemoveAction && (
        <IconButton
          className="bar-button"
          label="editor.removeAction"
          onClick={props.onRemoveAction}
        >
          <RemoveActionIcon />
        </IconButton>
      )}
      {props.actor && (
        <>
          <IconButton
            className="bar-button"
            label="editor.turn"
            onClick={props.actor.onTurn}
          >
            <TurnIcon />
          </IconButton>
          <IconButton
            className="bar-button"
            label="editor.smaller"
            onClick={props.actor.onSmaller}
          >
            <SmallerIcon />
          </IconButton>
          <IconButton
            className="bar-button"
            label="editor.bigger"
            onClick={props.actor.onBigger}
          >
            <BiggerIcon />
          </IconButton>
          <IconButton
            className="bar-button"
            label="editor.removeActor"
            onClick={props.actor.onRemove}
          >
            <DeleteIcon />
          </IconButton>
        </>
      )}
    </div>
  );
}

/** The toolbar of the selected speech bubble. */
export function BubbleBar(props: { onEditText(): void; onRemove(): void }) {
  const { tr } = useI18n();
  return (
    <div className="action-bar" role="toolbar" aria-label={tr('bubble.title')}>
      <IconButton
        className="bar-button"
        label="bubble.editText"
        onClick={props.onEditText}
      >
        <EditIcon />
      </IconButton>
      <IconButton
        className="bar-button"
        label="bubble.remove"
        onClick={props.onRemove}
      >
        <DeleteIcon />
      </IconButton>
    </div>
  );
}

/**
 * The toolbar of the camera: a new camera move or jump at the current time,
 * and the removal of the one whose view the camera holds.
 */
export function CameraBar(props: {
  onMove?: (() => void) | undefined;
  onJump?: (() => void) | undefined;
  onRemove?: (() => void) | undefined;
  /** What the remove button does: removes an entry or resets the start view. */
  removeLabel: TextKey;
}) {
  const { tr } = useI18n();
  return (
    <div className="action-bar" role="toolbar" aria-label={tr('editor.camera')}>
      <IconButton
        className="bar-button"
        label="camera.addMove"
        onClick={props.onMove}
      >
        <CameraMoveIcon />
      </IconButton>
      <IconButton
        className="bar-button"
        label="camera.addJump"
        onClick={props.onJump}
      >
        <CameraJumpIcon />
      </IconButton>
      <div className="divider" />
      <IconButton
        className="bar-button"
        label={props.removeLabel}
        onClick={props.onRemove}
      >
        <DeleteIcon />
      </IconButton>
    </div>
  );
}

/**
 * The toolbar of the row of the time of day or the weather: a new change at
 * the current time, and the removal of the change that the scene holds there.
 */
export function ChangeBar(props: {
  row: 'time' | 'weather';
  onAdd?: (() => void) | undefined;
  onRemove?: (() => void) | undefined;
}) {
  const { tr } = useI18n();
  const k = props.row === 'time' ? 'sky' : 'weather';
  return (
    <div
      className="action-bar"
      role="toolbar"
      aria-label={tr(
        props.row === 'time' ? 'editor.timeOfDay' : 'editor.weather',
      )}
    >
      <IconButton
        className="bar-button"
        label={`${k}.addChange`}
        onClick={props.onAdd}
      >
        <PlusIcon size={20} />
      </IconButton>
      <div className="divider" />
      <IconButton
        className="bar-button"
        label={`${k}.removeChange`}
        onClick={props.onRemove}
      >
        <DeleteIcon />
      </IconButton>
    </div>
  );
}

/** The toolbar of the selected talk span or expression. */
export function FaceBar(props: {
  kind: 'talk' | 'expression';
  onRemove(): void;
}) {
  const { tr } = useI18n();
  return (
    <div className="action-bar" role="toolbar" aria-label={tr('face.title')}>
      <IconButton
        className="bar-button"
        label={
          props.kind === 'talk' ? 'face.removeTalk' : 'face.removeExpression'
        }
        onClick={props.onRemove}
      >
        <DeleteIcon />
      </IconButton>
    </div>
  );
}

/**
 * Shown on the stage while the user picks an expression. Each button sets
 * the expression at the playhead.
 */
export function ExpressionBar(props: {
  onPick(kind: ExpressionKind): void;
  onClose(): void;
}) {
  const { tr } = useI18n();
  return (
    <div
      className="action-bar"
      role="toolbar"
      aria-label={tr('face.setExpression')}
    >
      {EXPRESSION_KINDS.map((kind) => (
        <button
          key={kind}
          type="button"
          className="bar-button"
          aria-label={tr(`expression.${kind}`)}
          title={tr(`expression.${kind}`)}
          onClick={() => props.onPick(kind)}
        >
          <ExpressionIcon kind={kind} size={26} />
        </button>
      ))}
      <div className="divider" />
      <IconButton className="bar-button" label="close" onClick={props.onClose}>
        <CloseIcon />
      </IconButton>
    </div>
  );
}

/** A prop in a hand of the actor, for the toolbar of the hands. */
export interface HeldTool {
  id: string;
  name: string;
  onPutDown(): void;
  /** Starts to choose who gets the prop. Left out without other takers. */
  onGive?: (() => void) | undefined;
}

/**
 * The toolbar of the hands of an actor, or of one selected arm action. While
 * the user chooses a prop or a character on the stage, it tells what to tap.
 */
export function HandBar(props: {
  /** What to tap on the stage, if the user is choosing something there. */
  hint?: TextKey | undefined;
  onPickUp?: (() => void) | undefined;
  held: readonly HeldTool[];
  onWave?: (() => void) | undefined;
  onRemove?: (() => void) | undefined;
  onClose(): void;
}) {
  const { tr } = useI18n();
  return (
    <div className="action-bar" role="toolbar" aria-label={tr('hands.title')}>
      {props.hint ? (
        <span className="bar-hint" role="status">
          {tr(props.hint)}
        </span>
      ) : (
        <>
          {!props.onRemove && (
            <>
              <IconButton
                className="bar-button"
                label="hands.pickUp"
                onClick={props.onPickUp}
              >
                <PickUpIcon />
              </IconButton>
              <IconButton
                className="bar-button"
                label="hands.wave"
                onClick={props.onWave}
              >
                <WaveIcon />
              </IconButton>
            </>
          )}
          {props.held.map((h) => (
            <div key={h.id} className="bar-group">
              {/* With a prop in each hand, the names tell the buttons apart. */}
              {props.held.length > 1 && (
                <span className="bar-hint">{h.name}</span>
              )}
              <IconButton
                className="bar-button"
                label="hands.putDown"
                vars={{ name: h.name }}
                onClick={h.onPutDown}
              >
                <PutDownIcon />
              </IconButton>
              <IconButton
                className="bar-button"
                label="hands.give"
                vars={{ name: h.name }}
                onClick={h.onGive}
              >
                <GiveIcon />
              </IconButton>
            </div>
          ))}
          {props.onRemove && (
            <IconButton
              className="bar-button"
              label="hands.remove"
              onClick={props.onRemove}
            >
              <DeleteIcon />
            </IconButton>
          )}
        </>
      )}
      <div className="divider" />
      <IconButton className="bar-button" label="close" onClick={props.onClose}>
        <CloseIcon />
      </IconButton>
    </div>
  );
}
