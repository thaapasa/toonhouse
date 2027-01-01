// The properties pane: all the data of the selection, which the user can read
// and change. It shows the scene when nothing is selected, the actor when an
// actor is selected, and also the action when an action is selected on the
// timeline. A selected speech bubble, the selected camera, the selected row
// of the time of day or the weather, and a selected talk span or expression
// show their own sections.
import type {
  Action,
  Actor,
  Background,
  Bubble,
  CastMember,
  ClipId,
  Pt,
  Scene,
} from '@toonhouse/model';
import {
  actionSpeed,
  actorStateAt,
  type BubbleAnchor,
  type CastActor,
  castMemberOf,
  type CastScene,
  clipsFor,
  clipStartOf,
  type Hold,
  isMoving,
  sortedActions,
  walkTime,
} from '@toonhouse/renderer';
import type { ReactNode } from 'react';

import { IconButton } from '../components/IconButton.tsx';
import {
  CloseIcon,
  DeleteIcon,
  InsertPointIcon,
  PinIcon,
} from '../components/icons.tsx';
import { useI18n } from '../i18n/index.tsx';
import { type BackgroundAsset, kindOf, rigAsset } from '../library/index.ts';
import type { ArmSelection } from './armEdit.ts';
import { ArmSection } from './ArmSection.tsx';
import { BubbleSection } from './BubbleSection.tsx';
import { CameraSection } from './CameraSection.tsx';
import {
  clearOverride,
  hasSetting,
  overrideColor,
  overridePiece,
  overrideScale,
} from './castEdit.ts';
import type { FaceSelection } from './faceEdit.ts';
import { FaceSection } from './FaceSection.tsx';
import type { EditRun } from './history.ts';
import { useNames } from './names.ts';
import { NumberField } from './NumberField.tsx';
import { pointIndex, pointKey } from './pointKeys.ts';
import {
  actionsOf,
  insertPoint,
  movePoint,
  moveStart,
  removePoint,
  savedPoint,
  setClip,
  setClipStart,
  setLength,
  setLook,
  setSpeed,
  updateAction,
  updateActions,
  updateActor,
} from './sceneEdit.ts';
import { SettingsFields } from './SettingsFields.tsx';
import { changeHolder, changesOf, type SkyRow } from './skyEdit.ts';
import {
  NewLookButton,
  SkyFields,
  StartWeatherFields,
  TimeChangeSection,
  WeatherChangeSection,
} from './SkySection.tsx';
import type { TimelineSelection } from './Timeline.tsx';

interface Props {
  scene: CastScene;
  /** The cast of the cartoon. */
  cast: readonly CastMember[];
  bg: BackgroundAsset | null;
  selection: TimelineSelection | null;
  /** The selected bubble, which the pane shows instead of the selection. */
  bubble: Bubble | null;
  /** Where the actors are at the current time. */
  anchors: ReadonlyMap<string, BubbleAnchor>;
  /** Goes up by one each time the text of the bubble should get the focus. */
  textFocus: number;
  onEditBubble(fn: (b: Bubble) => Bubble, run?: EditRun): void;
  /** Whether the camera is selected, which the pane shows instead of the selection. */
  cameraSelected: boolean;
  t: number;
  /** The length of the scene in seconds. */
  duration: number;
  fps: number;
  /** The selected row of the time of day or the weather, which the pane shows instead of the selection. */
  skyRow: SkyRow | null;
  /** The selected talk span or expression, which the pane shows instead of the selection. */
  face: FaceSelection | null;
  /** The selected arm action, which the pane shows instead of the selection. */
  arm: ArmSelection | null;
  holds: readonly Hold[];
  /** Where the prop of a hold stands after it, or null if it has no end. */
  placeAfter(hold: Hold): Pt | null;
  /** Starts to choose another target for the selected pointing. */
  onChangeTarget(): void;
  onEdit(fn: (scene: Scene) => Scene, run?: EditRun): void;
  onSeek(t: number): void;
  /** `run` changed the clip of the selected action, so it may now be a walk without points. */
  onClipChanged(action: Action, run: EditRun): void;
  /** The key of the selected point of the walk, see `pointKey`. */
  pickedPoint: number | null;
  /** The user works on a point in the pane, which selects it. */
  onPickPoint(key: number): void;
  onEditMember(id: string): void;
  /** Makes a cast member from the actor, which has none. */
  onCastFromActor(actorId: string): void;
  /** Whether the pane has its own column beside the stage. */
  attached: boolean;
  onAttach(attached: boolean): void;
  onClose(): void;
}

export function PropertiesPane(props: Props) {
  const { tr } = useI18n();
  const { scene, bg, selection } = props;
  const actor = selection
    ? scene.actors.find((a) => a.id === selection.actorId)
    : undefined;
  const action =
    selection?.actionId != null
      ? actionsOf(scene, selection.actorId).find(
          (a) => a.id === selection.actionId,
        )
      : undefined;

  let content: ReactNode;
  if (!bg) content = <p className="muted small">{tr('properties.noScene')}</p>;
  else if (props.bubble)
    content = (
      <BubbleSection
        key={props.bubble.id}
        scene={scene}
        cast={props.cast}
        bubble={props.bubble}
        anchors={props.anchors}
        textFocus={props.textFocus}
        onEdit={props.onEditBubble}
        onSeek={props.onSeek}
      />
    );
  else if (props.cameraSelected)
    content = (
      <CameraSection
        scene={scene}
        bg={bg.background}
        t={props.t}
        fps={props.fps}
        onEdit={props.onEdit}
        onSeek={props.onSeek}
      />
    );
  else if (props.skyRow)
    content = (
      <SkyRowSection
        scene={scene}
        bg={bg.background}
        row={props.skyRow}
        t={props.t}
        fps={props.fps}
        onEdit={props.onEdit}
        onSeek={props.onSeek}
      />
    );
  else if (props.face)
    content = (
      <FaceSection
        key={props.face.id}
        scene={scene}
        cast={props.cast}
        selection={props.face}
        onEdit={props.onEdit}
        onSeek={props.onSeek}
      />
    );
  else if (props.arm)
    content = (
      <ArmSection key={props.arm.id} {...props} selection={props.arm} />
    );
  else if (!selection) content = <SceneSection key={scene.id} {...props} />;
  else
    content = (
      <>
        {actor ? (
          <ActorSection key={actor.id} {...props} actor={actor} />
        ) : (
          <SceneSection key={scene.id} {...props} />
        )}
        {actor && action && (
          <ActionSection
            key={action.id}
            {...props}
            actor={actor}
            action={action}
          />
        )}
      </>
    );

  return (
    <section
      className={
        props.attached ? 'properties-pane attached' : 'properties-pane'
      }
      aria-label={tr('properties.title')}
    >
      <div className="pane-head">
        <h2>{tr('properties.title')}</h2>
        <IconButton
          label="properties.attach"
          small
          pressed={props.attached}
          onClick={() => props.onAttach(!props.attached)}
        >
          <PinIcon filled={props.attached} />
        </IconButton>
        <IconButton label="properties.hide" small onClick={props.onClose}>
          <CloseIcon />
        </IconButton>
      </div>
      {content}
    </section>
  );
}

function SceneSection(props: Props) {
  const { tr } = useI18n();
  const names = useNames();
  const { scene } = props;
  return (
    <div className="pane-section">
      <h3>
        {scene.background
          ? names.background(scene.background)
          : tr('editor.background')}
      </h3>
      <NumberField
        label={tr('properties.sceneLength')}
        value={props.duration}
        step={1}
        decimals={2}
        unit={tr('properties.seconds')}
        onChange={(v) => props.onEdit((s) => setLength(s, v))}
      />
      {scene.length === undefined && (
        <p className="muted small">{tr('properties.lengthAuto')}</p>
      )}
      {props.bg && (
        <>
          <SkyFields
            scene={scene}
            bg={props.bg.background}
            onEdit={props.onEdit}
          />
          <StartWeatherFields scene={scene} onEdit={props.onEdit} />
          <NewLookButton onEdit={props.onEdit} />
        </>
      )}
    </div>
  );
}

/**
 * The row of the time of day or the weather: the change that the scene holds
 * at the current time, or the start values before the first change.
 */
function SkyRowSection(props: {
  scene: Scene;
  bg: Background;
  row: SkyRow;
  t: number;
  fps: number;
  onEdit: Props['onEdit'];
  onSeek(t: number): void;
}) {
  const { tr } = useI18n();
  const { scene, row } = props;
  if (row === 'time') {
    const { change, moving } = changeHolder(changesOf(scene, 'time'), props.t);
    if (change)
      return (
        <TimeChangeSection
          key={change.id}
          {...props}
          change={change}
          moving={moving}
        />
      );
    return (
      <div className="pane-section">
        <h3>{tr('editor.timeOfDay')}</h3>
        <SkyFields scene={scene} bg={props.bg} onEdit={props.onEdit} />
      </div>
    );
  }
  const { change, moving } = changeHolder(changesOf(scene, 'weather'), props.t);
  if (change)
    return (
      <WeatherChangeSection
        key={change.id}
        {...props}
        change={change}
        moving={moving}
      />
    );
  return (
    <div className="pane-section">
      <h3>{tr('editor.weather')}</h3>
      <StartWeatherFields scene={scene} onEdit={props.onEdit} />
      <NewLookButton onEdit={props.onEdit} />
    </div>
  );
}

function ActorSection(props: Props & { actor: CastActor }) {
  const { tr } = useI18n();
  const names = useNames();
  const { actor } = props;
  const member = castMemberOf(actor, props.cast);
  const asset = rigAsset(actor.asset);
  const edit = (fn: (a: Actor) => Actor) =>
    props.onEdit((s) => updateActor(s, actor.id, fn));
  const move = (p: Partial<Pt>) =>
    edit((a) => ({ ...a, at: savedPoint({ ...a.at, ...p }) }));
  return (
    <div className="pane-section">
      <h3>{names.actors(props.scene, props.cast).get(actor.id)}</h3>
      <div className="pane-row cast-row">
        <span>
          {member
            ? tr('cast.memberName', { name: names.member(member) })
            : tr('cast.none')}
        </span>
        <button
          type="button"
          className="button small"
          onClick={() =>
            member
              ? props.onEditMember(member.id)
              : props.onCastFromActor(actor.id)
          }
        >
          {tr(member ? 'cast.editMember' : 'cast.fromActor')}
        </button>
      </div>
      <p className="muted small">{tr('properties.startHint')}</p>
      <NumberField
        label={tr('properties.x')}
        value={actor.at.x}
        step={10}
        decimals={1}
        onChange={(x) => move({ x })}
      />
      <NumberField
        label={tr('properties.y')}
        value={actor.at.y}
        step={10}
        decimals={1}
        onChange={(y) => move({ y })}
      />
      <div className="pane-row">
        <span>{tr('properties.facing')}</span>
        <div
          className="segmented"
          role="group"
          aria-label={tr('properties.facing')}
        >
          {([-1, 1] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={actor.facing === f}
              onClick={() => edit((a) => ({ ...a, facing: f }))}
            >
              {tr(f === 1 ? 'properties.right' : 'properties.left')}
            </button>
          ))}
        </div>
      </div>
      {asset && (
        <>
          <h4>{tr('settings.title')}</h4>
          {member && <p className="muted small">{tr('settings.actorHint')}</p>}
          <SettingsFields
            asset={asset}
            prefix={`actor-${actor.id}`}
            settings={actor.settings}
            isOverride={(key) => hasSetting(actor.overrides, key)}
            hasMember={member !== undefined}
            onScale={(v) => edit((a) => overrideScale(a, v))}
            onColor={(setting, preset) =>
              edit((a) => overrideColor(a, setting, preset))
            }
            onPiece={(setting, option) =>
              edit((a) => overridePiece(a, setting, option))
            }
            onClear={(key) => edit((a) => clearOverride(a, key))}
          />
        </>
      )}
    </div>
  );
}

function ActionSection(props: Props & { actor: CastActor; action: Action }) {
  const { tr } = useI18n();
  const names = useNames();
  const { actor, action, bg, scene } = props;
  const actorId = actor.id;
  const kind = kindOf(actor.asset);
  if (!kind || !bg) return null;
  const clips = clipsFor(kind);
  const moves = isMoving(kind, action.clip);

  const editAction = (fn: (a: Action) => Action, run?: EditRun) =>
    props.onEdit(
      (s) =>
        updateActions(s, actorId, (list) => updateAction(list, action.id, fn)),
      run,
    );
  const sorted = sortedActions(actionsOf(scene, actorId));
  const next = sorted[sorted.findIndex((a) => a.id === action.id) + 1];
  const end = Math.min(next?.t ?? props.duration, props.duration);
  const frame = 1 / props.fps;

  const changeClip = (clip: ClipId) => {
    const changed = setClip(action, clip, isMoving(kind, clip));
    const run = {};
    editAction(() => changed, run);
    props.onClipChanged(changed, run);
  };
  const changeStart = (t: number, closed: boolean) => {
    props.onEdit((s) =>
      updateActions(s, actorId, (list) => moveStart(list, action.id, t)),
    );
    // The playhead stays with the new selection.
    if (closed) return;
    const moved = moveStart(actionsOf(scene, actorId), action.id, t);
    props.onSeek(moved.find((a) => a.id === action.id)?.t ?? t);
  };

  return (
    <div className="pane-section">
      <h3>{tr('properties.action')}</h3>
      <div className="pane-row">
        <label htmlFor="properties-clip">{tr('properties.clip')}</label>
        <select
          id="properties-clip"
          className="pane-select"
          value={action.clip}
          onChange={(e) => changeClip(e.target.value as ClipId)}
        >
          {clips.map((c) => (
            <option key={c.id} value={c.id}>
              {names.clip(c.id)}
            </option>
          ))}
        </select>
      </div>
      <NumberField
        label={tr('properties.start')}
        value={action.t}
        step={frame}
        decimals={2}
        unit={tr('properties.seconds')}
        onChange={changeStart}
      />
      <p className="muted small">
        {tr(next ? 'properties.endsAtNext' : 'properties.endsAtScene', {
          time: end.toFixed(2),
        })}
      </p>
      <NumberField
        label={tr('properties.speed')}
        value={actionSpeed(action)}
        step={0.25}
        decimals={2}
        unit="×"
        onChange={(v) => editAction((a) => setSpeed(a, v))}
      />
      <NumberField
        label={tr('properties.clipStart')}
        value={clipStartOf(action) * 100}
        step={10}
        decimals={1}
        unit="%"
        onChange={(v) => editAction((a) => setClipStart(a, v / 100))}
      />
      {kind === 'jointed' && (
        <div className="pane-row">
          <span>{tr('properties.look')}</span>
          <div
            className="segmented"
            role="group"
            aria-label={tr('properties.look')}
          >
            {[false, true].map((camera) => (
              <button
                key={String(camera)}
                type="button"
                aria-pressed={(action.look === 'camera') === camera}
                onClick={() => editAction((a) => setLook(a, camera))}
              >
                {tr(
                  camera ? 'properties.lookCamera' : 'properties.lookForward',
                )}
              </button>
            ))}
          </div>
        </div>
      )}
      {moves && (
        <WalkPath
          {...props}
          actor={actor}
          action={action}
          kind={kind}
          onEditAction={editAction}
        />
      )}
    </div>
  );
}

function WalkPath(
  props: Props & {
    actor: CastActor;
    action: Action;
    kind: Exclude<ReturnType<typeof kindOf>, null>;
    onEditAction(fn: (a: Action) => Action): void;
  },
) {
  const { tr } = useI18n();
  const { actor, action, kind } = props;
  const bg = props.bg!.background;
  const path = action.path ?? [];
  const start = actorStateAt(actor, kind, bg, action.t).at;
  const arrives = walkTime(actor, kind, bg, action);
  const editPath = (fn: (p: Pt[]) => Pt[]) =>
    props.onEditAction((a) => {
      const old = a.path ?? [];
      const next = fn(old);
      return next === old ? a : { ...a, path: next };
    });
  /** Changes the point with the key, if it is still on the path. */
  const setPoint = (key: number, p: Partial<Pt>) =>
    editPath((list) => {
      const i = pointIndex(list, key);
      return i < 0 ? list : movePoint(list, i, { ...list[i]!, ...p });
    });
  const keys = path.map(pointKey);

  return (
    <div className="walk-points">
      <h4>{tr('properties.path')}</h4>
      {arrives !== null && (
        <p className="muted small">
          {tr('properties.arrives', { time: (action.t + arrives).toFixed(2) })}
        </p>
      )}
      <div className="point-row head" aria-hidden>
        <span />
        <span>{tr('properties.x')}</span>
        <span>{tr('properties.y')}</span>
      </div>
      <div className="point-row">
        <span className="point-number" title={tr('properties.walkStart')}>
          0
        </span>
        <span className="point-value">{start.x.toFixed(1)}</span>
        <span className="point-value">{start.y.toFixed(1)}</span>
      </div>
      {path.map((p, i) => (
        <div
          // The same point object twice on the path would share a key.
          key={keys.indexOf(keys[i]!) === i ? keys[i] : `${keys[i]}-${i}`}
          className={
            keys[i] === props.pickedPoint ? 'point-row picked' : 'point-row'
          }
          onFocus={() => props.onPickPoint(keys[i]!)}
          onPointerDown={() => props.onPickPoint(keys[i]!)}
        >
          <span className="point-number">{i + 1}</span>
          <NumberField
            label={tr('properties.pointX', { n: i + 1 })}
            hideLabel
            value={p.x}
            decimals={1}
            onChange={(x) => setPoint(keys[i]!, { x })}
          />
          <NumberField
            label={tr('properties.pointY', { n: i + 1 })}
            hideLabel
            value={p.y}
            decimals={1}
            onChange={(y) => setPoint(keys[i]!, { y })}
          />
          <IconButton
            label="properties.insertPoint"
            vars={{ n: i + 1 }}
            small
            onClick={() => editPath((list) => insertPoint(list, i, start))}
          >
            <InsertPointIcon />
          </IconButton>
          <IconButton
            label="properties.removePoint"
            vars={{ n: i + 1 }}
            small
            // A walk without points would walk on the spot.
            disabled={path.length <= 1}
            onClick={() => editPath((list) => removePoint(list, i))}
          >
            <DeleteIcon />
          </IconButton>
        </div>
      ))}
      <p className="muted small">{tr('properties.pathHint')}</p>
    </div>
  );
}
