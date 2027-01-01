// The editor of the scenes of a cartoon. The user picks a background and adds
// actors from the library, moves to a time on the timeline and starts an
// action for the selected actor there. The action goes on until the next
// action of the same actor.
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import {
  type Cartoon,
  CONTENT_LIMITS,
  type SavedContent,
} from '@toonhouse/api';
import type {
  Action,
  Actor,
  Bubble,
  CartoonContent,
  CastMember,
  ClipId,
  Expression,
  ExpressionKind,
  Pt,
  Scene,
  TalkSpan,
} from '@toonhouse/model';
import {
  actorRig,
  actorStateAt,
  cameraHolder,
  type CastActor,
  castScene,
  FPS,
  GESTURE_IN,
  holdsAt,
  isMoving,
  sceneFrame,
  sceneHolds,
  sceneLength,
} from '@toonhouse/renderer';
import { usePlayback } from '@toonhouse/stage';
import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useState,
} from 'react';

import { contentQuery } from '../api.ts';
import { Dialog } from '../components/Dialog.tsx';
import { IconButton } from '../components/IconButton.tsx';
import {
  BackgroundIcon,
  BackIcon,
  BubbleIcon,
  CastIcon,
  CharacterIcon,
  PlayIcon,
  PropertiesIcon,
  PropIcon,
  RedoIcon,
  SoundIcon,
  UndoIcon,
} from '../components/icons.tsx';
import { SharingButton } from '../components/SharingDialog.tsx';
import { useI18n } from '../i18n/index.tsx';
import {
  type BackgroundAsset,
  backgroundAsset,
  kindOf,
  LIBRARY,
  type RigAsset,
} from '../library/index.ts';
import {
  ActionBar,
  BubbleBar,
  CameraBar,
  ChangeBar,
  ExpressionBar,
  FaceBar,
  HandBar,
  type HeldTool,
} from './ActionBar.tsx';
import { actionGroups, currentClip, type MenuAction } from './actionMenu.ts';
import {
  type ArmSelection,
  armsOf,
  dragArm,
  giveTo,
  type HandAction,
  type HandMode,
  hasArm,
  heldBy,
  newHandAction,
  pickUp,
  propsToPick,
  putDown,
  removeArm,
  setPutPlace,
  setTarget,
  takers,
  updateArms,
} from './armEdit.ts';
import { addBubble, newBubble, removeBubble, updateBubble } from './bubbles.ts';
import {
  addCameraEntry,
  canAddCameraEntry,
  dragCameraEntry,
  newCameraEntry,
  removeCameraEntry,
  resetStartView,
  setCameraView,
  withBackground,
} from './cameraEdit.ts';
import { CartoonTitle } from './CartoonTitle.tsx';
import { CastMemberDialog, FromActorDialog } from './CastDialogs.tsx';
import {
  addCastMember,
  castFromActor,
  newCastMember,
  overrideScale,
  removeCastMember,
} from './castEdit.ts';
import { withCollapsed } from './collapse.ts';
import { EditorStage, type WalkEdit } from './EditorStage.tsx';
import {
  dragTalk,
  expressionsOf,
  type FaceSelection,
  hasFaceItem,
  moveExpression,
  newTalk,
  removeExpression,
  removeTalk,
  setExpression,
  talksOf,
  updateExpressions,
  updateTalks,
} from './faceEdit.ts';
import type { EditRun } from './history.ts';
import { clearKeptContent, keptContent } from './keptContent.ts';
import { editorCommand, isTyping } from './keys.ts';
import { LibraryPanel, type LibraryTab } from './LibraryPanel.tsx';
import { useNames } from './names.ts';
import { pointIndex, pointKey } from './pointKeys.ts';
import { PreviewButton } from './PreviewButton.tsx';
import { PropertiesPane } from './PropertiesPane.tsx';
import { SaveProblem } from './SaveProblem.tsx';
import { type SaverStart, startFrom } from './saver.ts';
import {
  actionsOf,
  addPoint,
  canAddPoint,
  moveActor,
  moveBlock,
  movePoint,
  moveStart,
  newId,
  newScene,
  removeAction,
  removeActor,
  removeEmptyWalk,
  removePoint,
  removeScene,
  savedPoint,
  savedTime,
  setLength,
  setLook,
  startAction,
  stepSize,
  updateAction,
  updateActions,
  updateActor,
  updateScene,
} from './sceneEdit.ts';
import {
  addChange,
  canAddChange,
  changeHolder,
  changesOf,
  dragChange,
  newTimeChange,
  newWeatherChange,
  nextScene,
  removeChange,
  type SkyRow,
} from './skyEdit.ts';
import { TimeBar } from './TimeBar.tsx';
import { Timeline, type TimelineSelection } from './Timeline.tsx';
import {
  MIN_STAGE_AREA_HEIGHT,
  MIN_TIMELINE_HEIGHT,
  TimelineGrip,
} from './TimelineGrip.tsx';
import { timelineLength } from './timelineMath.ts';
import { useCartoonContent } from './useCartoonContent.ts';

const PANE_KEY = 'toonhouse-properties-open';
const ATTACH_KEY = 'toonhouse-properties-attached';
const TIMELINE_OPEN_KEY = 'toonhouse-timeline-open';
const TIMELINE_HEIGHT_KEY = 'toonhouse-timeline-height';
const TIMELINE_HEIGHT = 200;
/** The width of the floating properties pane with its margins, in CSS pixels. */
const PANE_COVER = 316;

/** A cartoon without scenes gets its first scene when it opens. */
const withScene = (c: CartoonContent): CartoonContent =>
  c.scenes.length > 0 ? c : { ...c, scenes: [newScene()] };

/**
 * A place for a new actor: the start point of the background, or the
 * nearest free place beside it.
 */
function freeSpot(bg: BackgroundAsset, actors: readonly Actor[]): Pt {
  const { start } = bg.background.ground;
  const step = bg.background.width * 0.08;
  for (let i = 0; i < 12; i++) {
    const x = start.x + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * step;
    if (x < 0 || x > bg.background.width) continue;
    const taken = actors.some(
      (a) => Math.hypot(a.at.x - x, a.at.y - start.y) < step / 2,
    );
    if (!taken) return { x, y: start.y };
  }
  return start;
}

export function Editor(props: { cartoon: Cartoon; initial: SavedContent }) {
  const { cartoon } = props;
  const { tr } = useI18n();
  const names = useNames();
  const queryClient = useQueryClient();
  // The edits kept over a login go on from where they were.
  const [start] = useState((): SaverStart => {
    const { dropKept, ...start } = startFrom(
      props.initial,
      keptContent(cartoon.id),
    );
    if (dropKept) clearKeptContent(cartoon.id);
    return { ...start, content: withScene(start.content) };
  });
  const doc = useCartoonContent(cartoon.id, start);
  const scenes = doc.content.scenes;
  const cast = doc.content.cast ?? [];
  const [sceneIndex, setSceneIndex] = useState(0);
  const index = Math.min(sceneIndex, scenes.length - 1);
  // The edits change the scene as it is saved, and the rest of the editor
  // sees the settings of each actor worked out from the cast.
  const scene = castScene(scenes[index]!, cast);
  const bg = backgroundAsset(scene.background);
  const [library, setLibrary] = useState<LibraryTab | null>(
    scene.background ? null : 'background',
  );
  const [selected, setSelected] = useState<TimelineSelection | null>(null);
  // Whether the next tap on the stage adds a point to the selected walk.
  const [addingPoint, setAddingPoint] = useState(false);
  // The key of the selected point of the selected walk, see `pointKey`.
  const [pickedKey, setPickedKey] = useState<number | null>(null);
  // The latest walk that began without points, and the edits that made it.
  const [newWalk, setNewWalk] = useState<{
    actionId: string;
    run: EditRun;
  } | null>(null);
  // A selected bubble takes the place of the selected actor or action.
  const [bubbleId, setBubbleId] = useState<string | null>(null);
  const [bubbleTool, setBubbleTool] = useState(false);
  // A selected camera takes the place of the other selections.
  const [cameraSelected, setCameraSelected] = useState(false);
  // So does a selected row of the time of day or the weather.
  const [skyRow, setSkyRow] = useState<SkyRow | null>(null);
  // And a selected talk span or expression in the face lane of an actor.
  const [faceSel, setFaceSel] = useState<FaceSelection | null>(null);
  // The actor whose expression the user picks in the expression bar.
  const [picking, setPicking] = useState<string | null>(null);
  // And a selected hold or wave in the hand lane of an actor.
  const [armSel, setArmSel] = useState<ArmSelection | null>(null);
  // The actor whose hands the user works on. The next tap on the stage chooses
  // the prop to pick up, who gets the prop of the hold `give`, or what to point
  // at, with a new action or with the pointing `change`.
  const [hands, setHands] = useState<{
    actorId: string;
    mode: HandMode;
    give?: string;
    change?: string;
  } | null>(null);
  // The playhead moved from `from` to `to` to show a new arm action. It goes
  // back with the selection, so that the next action starts at the same time.
  const [shown, setShown] = useState<{ from: number; to: number } | null>(null);
  // Whether the menu of the actions of the selected actor is open.
  const [menuOpen, setMenuOpen] = useState(false);
  // The actors whose lanes are hidden on the timeline, in all scenes.
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const collapse = (actorIds: readonly string[], on: boolean) =>
    setCollapsed((c) => withCollapsed(c, actorIds, on));
  const [textFocus, setTextFocus] = useState(0);
  const [removing, setRemoving] = useState(false);
  // The cast member whose dialog is open, or the actor to make one from.
  const [castDialog, setCastDialog] = useState<
    | { type: 'member'; id: string }
    | { type: 'fromActor'; actorId: string }
    | null
  >(null);
  const [paneOpen, setPaneOpenState] = useState(
    () => localStorage.getItem(PANE_KEY) !== 'false',
  );
  const setPaneOpen = (open: boolean) => {
    localStorage.setItem(PANE_KEY, String(open));
    setPaneOpenState(open);
  };
  // An attached pane takes its own column beside the stage, instead of
  // floating over it.
  const [attached, setAttachedState] = useState(
    () => localStorage.getItem(ATTACH_KEY) === 'true',
  );
  const setAttached = (on: boolean) => {
    localStorage.setItem(ATTACH_KEY, String(on));
    setAttachedState(on);
  };
  const [timelineOpen, setTimelineOpenState] = useState(
    () => localStorage.getItem(TIMELINE_OPEN_KEY) !== 'false',
  );
  const setTimelineOpen = (open: boolean) => {
    localStorage.setItem(TIMELINE_OPEN_KEY, String(open));
    setTimelineOpenState(open);
  };
  const [timelineHeight, setTimelineHeight] = useState(() =>
    Math.max(
      Number(localStorage.getItem(TIMELINE_HEIGHT_KEY)) || TIMELINE_HEIGHT,
      MIN_TIMELINE_HEIGHT,
    ),
  );

  const lengthOf = (s: Scene) =>
    sceneLength(castScene(s, cast), bg?.background ?? null, (a) =>
      kindOf(a.asset),
    );
  const duration = lengthOf(scene);
  const playback = usePlayback({
    duration,
    fps: FPS,
    loop: false,
    speed: 1,
    autoplay: false,
    seekLimit: timelineLength(duration),
  });
  const t = playback.t;
  // The user moved the playhead or played the cartoon.
  if (shown && shown.to !== t) setShown(null);

  // An undo can take away the selected actor or action. An actor whose
  // character or prop isn't in the library can't be selected.
  const found = selected && scene.actors.find((a) => a.id === selected.actorId);
  const selectedKind = found ? kindOf(found.asset) : null;
  const selectedActor = found && selectedKind ? found : null;
  const selection: TimelineSelection | null =
    !selected || !bg || !selectedActor
      ? null
      : {
          actorId: selected.actorId,
          actionId: actionsOf(scene, selected.actorId).some(
            (a) => a.id === selected.actionId,
          )
            ? selected.actionId
            : null,
        };
  const selectedBubble =
    (bubbleId !== null && scene.bubbles?.find((b) => b.id === bubbleId)) ||
    null;
  // An undo can take away the selected talk span or expression.
  const face = faceSel && bg && hasFaceItem(scene, faceSel) ? faceSel : null;
  const arm = armSel && bg && hasArm(scene, armSel) ? armSel : null;
  const rigOf = (actor: CastActor) => actorRig(LIBRARY, actor);
  const holds = sceneHolds(scene.actors, rigOf);
  const handActor =
    (hands &&
      (hands.change === undefined ||
        hasArm(scene, { actorId: hands.actorId, id: hands.change })) &&
      scene.actors.find((a) => a.id === hands.actorId)) ||
    null;
  const selectedAction = selectedActor?.actions.find(
    (a) => a.id === selection?.actionId,
  );
  const walk: WalkEdit | null =
    selectedActor &&
    selectedKind &&
    selectedAction &&
    isMoving(selectedKind, selectedAction.clip)
      ? { actorId: selectedActor.id, actionId: selectedAction.id }
      : null;
  const walkPath = (walk && selectedAction?.path) ?? [];
  const adding = walk !== null && addingPoint;
  // An undo or an edit in the pane can take away the selected point.
  const pickedPoint = pointIndex(walkPath, pickedKey) >= 0 ? pickedKey : null;

  const editScene = (fn: (s: Scene) => Scene, run?: EditRun) =>
    doc.edit((c) => updateScene(c, scene.id, fn), run);
  const editBubble = (id: string, fn: (b: Bubble) => Bubble, run?: EditRun) =>
    editScene((s) => updateBubble(s, id, fn), run);
  /** The content without the selected walk, if the walk has no points. */
  const dropEmptyWalk = (c: CartoonContent): CartoonContent =>
    walk && selectedKind && walkPath.length === 0
      ? updateScene(c, scene.id, (s) =>
          updateActions(s, walk.actorId, (a) =>
            removeEmptyWalk(a, walk.actionId, (id) =>
              isMoving(selectedKind, id),
            ),
          ),
        )
      : c;
  // The run of the selected walk while it is new and has no points.
  const newRun =
    walk && walkPath.length === 0 && newWalk?.actionId === walk.actionId
      ? newWalk.run
      : undefined;
  /**
   * Ends the work on the points of the selected walk. A walk without points
   * goes away. If its undo step is the latest one, that goes too, and the
   * action that the walk replaced comes back. An action of the editor that
   * edits the scene and leaves the walk calls this before its own edit.
   */
  const leaveWalk = () => {
    setAddingPoint(false);
    setPickedKey(null);
    doc.drop(newRun, dropEmptyWalk);
  };
  /** The content after `leaveWalk`, for leaving the editor. */
  const contentToLeave = () => doc.contentWithout(newRun, dropEmptyWalk);
  /** Selects an actor or an action, or nothing with null. */
  const select = (sel: TimelineSelection | null) => {
    if (!walk || sel?.actionId !== walk.actionId) leaveWalk();
    setPicking(null);
    setSelected(sel);
    setBubbleId(null);
    setCameraSelected(false);
    setSkyRow(null);
    setFaceSel(null);
    setArmSel(null);
    setHands(null);
    if (shown) playback.seek(shown.from);
    setShown(null);
  };
  /**
   * Selects a bubble. This, `selectFace` and `selectArm` also open the actor, so that the
   * selected thing shows on the timeline.
   */
  const selectBubble = ({ id, actorId }: Bubble) => {
    select(null);
    setBubbleId(id);
    if (actorId) collapse([actorId], false);
  };
  const selectBubbleById = (id: string) => {
    const bubble = scene.bubbles?.find((b) => b.id === id);
    if (bubble) selectBubble(bubble);
  };
  const selectCamera = () => {
    select(null);
    setCameraSelected(true);
    setBubbleTool(false);
  };
  const selectSkyRow = (row: SkyRow) => {
    select(null);
    setSkyRow(row);
    setBubbleTool(false);
  };
  const selectFace = (sel: FaceSelection) => {
    select(null);
    setFaceSel(sel);
    collapse([sel.actorId], false);
    setBubbleTool(false);
  };
  const selectArm = (sel: ArmSelection) => {
    select(null);
    setArmSel(sel);
    collapse([sel.actorId], false);
    setBubbleTool(false);
  };
  /** Selects a bubble and puts the focus in its text field. */
  const editBubbleText = (bubble: Bubble) => {
    selectBubble(bubble);
    setPaneOpen(true);
    setTextFocus((n) => n + 1);
  };
  /** The current time, on a whole frame. */
  const now = () => Math.round(t * FPS) / FPS;

  /** Opens scene `i` of `list`, which is the scenes after the edit, if any. */
  const openScene = (i: number, list: readonly Scene[] = scenes) => {
    setSceneIndex(i);
    select(null);
    setBubbleTool(false);
    playback.seek(0);
    setLibrary(list[i]?.background ? null : 'background');
  };
  const addScene = () => {
    leaveWalk();
    // The new scene goes on from the sky and the weather at the end of the
    // last scene.
    const last = scenes.at(-1);
    const end =
      last &&
      sceneLength(
        castScene(last, cast),
        backgroundAsset(last.background)?.background ?? null,
        (a) => kindOf(a.asset),
      );
    const next = nextScene(last, end ?? 0);
    doc.edit((c) => ({ ...c, scenes: [...c.scenes, next] }));
    openScene(scenes.length);
    setLibrary('background');
  };
  /** Removes the open scene and opens the scene before it. */
  const removeOpenScene = () => {
    leaveWalk();
    const next = removeScene(doc.content, scene.id);
    doc.edit(() => next);
    openScene(Math.max(index - 1, 0), next.scenes);
    setRemoving(false);
  };

  /** Adds a library character or prop, or a cast member, to the scene. */
  const addActor = (asset: RigAsset | CastMember) => {
    if (!bg) return;
    const member = 'name' in asset ? asset : null;
    const from = 'name' in asset ? asset.asset : asset;
    const actor: Actor = {
      id: newId(),
      asset: { kind: from.kind, id: from.id },
      ...(member && { cast: member.id }),
      at: freeSpot(bg, scene.actors),
      facing: 1,
      actions: [],
    };
    select({ actorId: actor.id, actionId: null });
    editScene((s) => ({ ...s, actors: [...s.actors, actor] }));
    setLibrary(null);
  };
  /** Makes a cast member from a library asset and opens its dialog. */
  const newMember = (asset: RigAsset) => {
    const member = newCastMember(asset, names.asset(asset));
    doc.edit((c) => addCastMember(c, member));
    setCastDialog({ type: 'member', id: member.id });
  };
  const makeFromActor = (actorId: string, name: string) => {
    doc.edit((c) => castFromActor(c, scene.id, actorId, name).content);
    setCastDialog(null);
  };

  const setBackground = (id: string) => {
    editScene((s) => withBackground(s, id));
    setLibrary(null);
  };

  /** Starts adding the first point of a walk that `run` made. */
  const startNewWalk = (actionId: string, run: EditRun) => {
    setNewWalk({ actionId, run });
    setAddingPoint(true);
    setBubbleTool(false);
    playback.setPlaying(false);
  };

  /** Starts a clip for the selection at the current time. */
  const startClip = (clip: ClipId) => {
    if (!selection) return;
    const { actorId } = selection;
    // The playhead can go a few seconds past the end of a scene, and so past
    // the latest time that the server saves.
    const at = Math.min(now(), CONTENT_LIMITS.time);
    playback.seek(at);
    const moves = selectedKind !== null && isMoving(selectedKind, clip);
    const action: Action = {
      id: newId(),
      t: at,
      clip,
      ...(moves && { path: [] }),
    };
    const run = {};
    select({ actorId, actionId: action.id });
    editScene(
      (s) => updateActions(s, actorId, (a) => startAction(a, action)),
      run,
    );
    if (moves) startNewWalk(action.id, run);
  };

  /**
   * Turns the face of an actor to the camera or back in its action at the
   * current time. An actor without one gets an action that stands.
   */
  const toggleLook = (actorId: string, action: Action | null) => {
    if (action) {
      const look = action.look !== 'camera';
      editScene((s) =>
        updateActions(s, actorId, (list) =>
          updateAction(list, action.id, (a) => setLook(a, look)),
        ),
      );
      return;
    }
    const added: Action = {
      id: newId(),
      t: Math.min(now(), CONTENT_LIMITS.time),
      clip: 'idle',
      look: 'camera',
    };
    select({ actorId, actionId: added.id });
    editScene((s) => updateActions(s, actorId, (a) => startAction(a, added)));
  };

  /** Adds a talk span for the actor at the current time and selects it. */
  const addTalk = (actorId: string) => {
    const span = newTalk(talksOf(scene, actorId), newId(), now());
    if (!span) return;
    selectFace({ actorId, kind: 'talk', id: span.id });
    editScene((s) => updateTalks(s, actorId, (talks) => [...talks, span]));
  };

  /** Sets the expression of the actor at the current time and selects it. */
  const pickExpression = (actorId: string, kind: ExpressionKind) => {
    const mark = {
      id: newId(),
      t: Math.min(now(), CONTENT_LIMITS.time),
      kind,
    };
    selectFace({ actorId, kind: 'expression', id: mark.id });
    editScene((s) =>
      updateExpressions(s, actorId, (list) => setExpression(list, mark)),
    );
  };

  /** Lets the user choose something on the stage for the hands of an actor. */
  const openHands = (actorId: string, mode: HandMode, give?: string) => {
    select({ actorId, actionId: null });
    setBubbleTool(false);
    playback.setPlaying(false);
    setHands({ actorId, mode, ...(give !== undefined && { give }) });
  };
  /** Lets the user choose another target for the selected pointing. */
  const changeTarget = ({ actorId, id }: ArmSelection) => {
    playback.setPlaying(false);
    setHands({ actorId, mode: 'point', change: id });
  };
  /** The user tapped an actor at a point, or something else with null. */
  const choose = (id: string | null, tap: Pt) => {
    if (!hands || !bg) return;
    const { actorId, give, change } = hands;
    const place = { bg: bg.background, rigOf };
    const at = now();
    if (hands.mode === 'point') {
      setHands(null);
      const target = id === null ? { at: tap } : { actor: id };
      if (change === undefined)
        addHandAction(actorId, { type: 'point', target });
      else
        editScene((s) =>
          updateArms(s, actorId, (l) => setTarget(l, change, target)),
        );
      return;
    }
    if (id === null) {
      setHands(null);
      return;
    }
    const from = holds.find(
      (h) => h.holder.id === actorId && h.action.id === give,
    );
    const taken =
      hands.mode === 'pick'
        ? pickUp(scene, place, actorId, id, at, newId)
        : from && giveTo(scene, place, from, id, at, newId);
    if (!taken) return;
    selectArm(taken.selection);
    editScene(taken.edit);
    // The stage shows the prop in the hand.
    playback.seek(taken.t);
  };
  /** The actor starts to put a prop down at the current time. */
  const putPropDown = (actorId: string, id: string) => {
    const at = now();
    const down = putDown(armsOf(scene, actorId), id, at);
    selectArm({ actorId, id });
    editScene((s) =>
      updateArms(s, actorId, (arms) => putDown(arms, id, at).arms),
    );
    playback.seek(down.t);
  };
  const addHandAction = (actorId: string, what: HandAction) => {
    const at = now();
    const arms = armsOf(scene, actorId);
    const made = newHandAction(arms, holds, actorId, newId(), at, what);
    if (!('action' in made)) return;
    const { action } = made;
    selectArm({ actorId, id: action.id });
    editScene((s) => updateArms(s, actorId, (list) => [...list, action]));
    // The stage shows the gesture, which starts from the pose of the body.
    if (action.type === 'wave') return;
    const to = at + GESTURE_IN;
    playback.seek(to);
    setShown({ from: at, to });
  };

  const editWalk = (fn: (path: Pt[]) => Pt[], run?: EditRun) => {
    if (!walk) return;
    editScene(
      (s) =>
        updateActions(s, walk.actorId, (actions) =>
          updateAction(actions, walk.actionId, (a) => {
            const old = a.path ?? [];
            const path = fn(old);
            return path === old ? a : { ...a, path };
          }),
        ),
      run,
    );
  };
  /** Edits the point of the walk with the key, if it is still on the path. */
  const editPoint = (
    key: number,
    fn: (path: Pt[], i: number) => Pt[],
    run?: EditRun,
  ) =>
    editWalk((path) => {
      const i = pointIndex(path, key);
      return i < 0 ? path : fn(path, i);
    }, run);
  const pickPoint = (key: number) => {
    setPickedKey(key);
    setAddingPoint(false);
  };
  const addWalkPoint = (at: Pt) => {
    if (!walk || !selectedAction) return;
    const point = savedPoint(at);
    if (newRun) {
      // The new walk and its first point are one step of undo, so that an
      // undo doesn't leave a walk without points. The run starts again from
      // the scene before the walk, so this edit adds the walk too.
      const action = { ...selectedAction, path: [point] };
      editScene(
        (s) => updateActions(s, walk.actorId, (a) => startAction(a, action)),
        newRun,
      );
    } else editWalk((path) => addPoint(path, point));
    pickPoint(pointKey(point));
  };
  const toggleAdding = () => {
    setAddingPoint(!adding);
    setPickedKey(null);
    setBubbleTool(false);
    // The stage doesn't show the path while the scene plays.
    playback.setPlaying(false);
  };
  const removePicked =
    pickedPoint !== null && walkPath.length > 1
      ? () => editPoint(pickedPoint, removePoint)
      : undefined;
  const undo = () => {
    setAddingPoint(false);
    doc.undo(newRun);
  };

  // The editor can close while a new walk has no points, such as when the user
  // goes back in the browser. The layout effect ends before the effect that
  // closes the saver.
  const closing = useEffectEvent(() => {
    const content = contentToLeave();
    if (content !== doc.content) doc.finish(content);
  });
  useLayoutEffect(() => () => closing(), []);

  const play = (on: boolean) => {
    if (on) {
      leaveWalk();
      setBubbleTool(false);
      setHands(null);
    }
    playback.setPlaying(on);
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    // The menu and the dialogs have keys of their own.
    if (menuOpen || removing || castDialog || isTyping(e.target)) return;
    const command = editorCommand(e);
    if (!command) return;
    const choosing = hands !== null;
    if (command === 'cancel' && !adding && !choosing) return;
    if (command === 'remove' && !removePicked) return;
    // Also keeps the keys from pressing the focused button or scrolling.
    e.preventDefault();
    // Holding an arrow key down steps on, one frame at a time.
    if (command === 'play') {
      if (!e.repeat) play(!playback.playing);
    } else if (command === 'back') playback.step(-1);
    else if (command === 'forward') playback.step(1);
    else if (command === 'start') playback.seek(0);
    else if (command === 'end') playback.seek(duration);
    else if (command === 'cancel') {
      setAddingPoint(false);
      if (choosing) setHands(null);
    } else if (command === 'remove') removePicked?.();
    else if (command === 'undo') undo();
    else doc.redo();
  });
  useEffect(() => {
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /** Adds a camera move or jump at the current time and selects it. */
  const addCamera = (jump: boolean) => {
    if (!bg) return;
    const at = now();
    const entry = newCameraEntry(scene, bg.background, newId(), at, jump);
    if (!entry) return;
    editScene((s) => addCameraEntry(s, entry));
    // The stage shows the view that the user sets next: the end of a move.
    playback.seek(entry.t + (entry.length ?? 0));
  };

  /** Adds a change of the time of day or the weather at the current time. */
  const addSkyChange = (row: SkyRow) => {
    const at = Math.min(now(), CONTENT_LIMITS.time);
    const change =
      row === 'time'
        ? newTimeChange(scene, newId(), at)
        : newWeatherChange(scene, newId(), at);
    if (!change) return;
    editScene((s) => addChange(s, row, change));
    // The pane shows the change at its end, where the user sets its target.
    playback.seek(change.t + change.length);
  };

  /** The tools for the prop of a hold, if the hand has it now. */
  const heldTool = ({ actorId, id }: ArmSelection): HeldTool | undefined => {
    const hold = heldBy(holds, actorId, t).find((h) => h.action.id === id);
    if (!hold || !bg) return undefined;
    const place = { bg: bg.background, rigOf };
    return {
      name: names.actors(scene, cast).get(hold.prop.id) ?? '',
      onPutDown: () => putPropDown(actorId, id),
      onGive:
        takers(scene, place, actorId).length > 0
          ? () => openHands(actorId, 'give', id)
          : undefined,
    };
  };

  const showMenu = (open: boolean) => {
    // The action starts where the user saw the scene when the menu opened.
    if (open) playback.setPlaying(false);
    setMenuOpen(open);
  };
  const openExpressions = (actorId: string) => {
    setAddingPoint(false);
    setPicking(actorId);
  };
  /** The user picked an action in the menu of an actor. */
  const pickAction = (actor: CastActor, action: MenuAction) => {
    const { id } = actor;
    switch (action.type) {
      case 'clip':
        return startClip(action.clip);
      case 'wave':
      case 'gesture':
        return addHandAction(id, action);
      case 'point':
        return openHands(id, 'point');
      case 'pickUp':
        return openHands(id, 'pick');
      case 'give':
        return action.hold && openHands(id, 'give', action.hold.action.id);
      case 'putDown':
        return action.hold && putPropDown(id, action.hold.action.id);
      case 'talk':
        return addTalk(id);
      case 'expression':
        return openExpressions(id);
      case 'look':
        return toggleLook(
          id,
          bg ? actorStateAt(actor, 'jointed', bg.background, t).action : null,
        );
    }
  };

  const holder = cameraHolder(scene, t);
  let toolbar: ReactNode = null;
  if (bg && skyRow) {
    const row = skyRow;
    const { change, moving } = changeHolder(changesOf(scene, row), t);
    toolbar = (
      <ChangeBar
        row={row}
        onAdd={
          canAddChange(scene, row, now()) ? () => addSkyChange(row) : undefined
        }
        onRemove={
          change
            ? () => {
                editScene((s) => removeChange(s, row, change.id));
                if (moving) playback.seek(change.t);
              }
            : undefined
        }
      />
    );
  } else if (bg && cameraSelected) {
    const at = now();
    const { entry, moving } = holder;
    toolbar = (
      <CameraBar
        onMove={
          canAddCameraEntry(scene, at, false)
            ? () => addCamera(false)
            : undefined
        }
        onJump={
          canAddCameraEntry(scene, at, true) ? () => addCamera(true) : undefined
        }
        removeLabel={
          entry
            ? entry.length
              ? 'camera.removeMove'
              : 'camera.removeJump'
            : 'camera.resetStart'
        }
        onRemove={
          entry
            ? () => {
                editScene((s) => removeCameraEntry(s, entry.id));
                if (moving) playback.seek(entry.t);
              }
            : scene.camera?.start
              ? () => editScene(resetStartView)
              : undefined
        }
      />
    );
  } else if (bg && selectedBubble) {
    const bubble = selectedBubble;
    toolbar = (
      <BubbleBar
        onEditText={() => editBubbleText(bubble)}
        onRemove={() => {
          editScene((s) => removeBubble(s, bubble.id));
          setBubbleId(null);
        }}
      />
    );
  } else if (bg && picking && scene.actors.some((a) => a.id === picking)) {
    const actorId = picking;
    toolbar = (
      <ExpressionBar
        onPick={(kind) => pickExpression(actorId, kind)}
        onClose={() => setPicking(null)}
      />
    );
  } else if (bg && handActor) {
    toolbar = (
      <HandBar
        hint={
          hands!.mode === 'give'
            ? 'hands.tapTaker'
            : hands!.mode === 'point'
              ? 'hands.tapTarget'
              : now() > 0
                ? 'hands.tapProp'
                : 'hands.tapPropAtStart'
        }
        onClose={() => setHands(null)}
      />
    );
  } else if (bg && arm) {
    const { actorId, id } = arm;
    toolbar = (
      <HandBar
        held={heldTool(arm)}
        onChangeTarget={
          armsOf(scene, actorId).find((a) => a.id === id)?.type === 'point'
            ? () => changeTarget(arm)
            : undefined
        }
        onRemove={() => {
          editScene((s) => updateArms(s, actorId, (l) => removeArm(l, id)));
          select(null);
        }}
        onClose={() => select({ actorId, actionId: null })}
      />
    );
  } else if (bg && face) {
    const { actorId, id } = face;
    toolbar = (
      <FaceBar
        kind={face.kind}
        onRemove={() => {
          editScene((s) =>
            face.kind === 'talk'
              ? updateTalks(s, actorId, (l) => removeTalk(l, id))
              : updateExpressions(s, actorId, (l) => removeExpression(l, id)),
          );
          setFaceSel(null);
        }}
      />
    );
  } else if (bg && selection) {
    const { actorId, actionId } = selection;
    const onRemoveAction = actionId
      ? () => {
          // This already removes a new walk without points.
          select({ actorId, actionId: null });
          editScene((s) =>
            updateActions(s, actorId, (a) => removeAction(a, actionId)),
          );
        }
      : undefined;
    if (selectedActor && selectedKind) {
      const kind = selectedKind;
      const place = { bg: bg.background, rigOf };
      const actorNames = names.actors(scene, cast);
      const id = selectedActor.id;
      // A new size from the size buttons is an override of this actor.
      const { scale } = selectedActor.settings;
      const resize = (step: 1 | -1) => {
        const next = stepSize(scale, step);
        return next === scale
          ? undefined
          : () =>
              editScene((s) =>
                updateActor(s, id, (a) => overrideScale(a, next)),
              );
      };
      toolbar = (
        <ActionBar
          menu={{
            current: currentClip(selectedActor, place, t),
            groups: actionGroups(scene, place, holds, selectedActor, now()),
            names: actorNames,
            open: menuOpen,
            onOpen: showMenu,
            onPick: (action) => pickAction(selectedActor, action),
          }}
          face={
            kind === 'prop'
              ? undefined
              : {
                  onTalk: newTalk(talksOf(scene, id), '', now())
                    ? () => addTalk(id)
                    : undefined,
                  onExpression: () => openExpressions(id),
                }
          }
          onPutDown={(() => {
            const hold = holds.find(
              (h) => h.prop.id === id && h.grab <= t && t < h.end,
            );
            return (
              hold && {
                name: actorNames.get(id) ?? '',
                run: () => putPropDown(hold.holder.id, hold.action.id),
              }
            );
          })()}
          walk={
            walk
              ? {
                  adding,
                  onAdd: canAddPoint(walkPath) ? toggleAdding : undefined,
                  onRemovePoint: removePicked,
                }
              : undefined
          }
          onRemoveAction={onRemoveAction}
          actor={{
            onTurn: () =>
              editScene((s) =>
                updateActor(s, id, (a) => ({
                  ...a,
                  facing: a.facing === 1 ? -1 : 1,
                })),
              ),
            onSmaller: resize(-1),
            onBigger: resize(1),
            onRemove: () => {
              select(null);
              editScene((s) => removeActor(s, id));
            },
          }}
        />
      );
    }
  }

  // While the cartoon doesn't play, a bubble shows at its full size also at
  // its first and last moments, so that the user can work on it.
  const frame =
    bg &&
    sceneFrame(scene, bg.background, LIBRARY, t, {
      pop: playback.playing,
      ground: true,
    });

  const pane = (
    <PropertiesPane
      scene={scene}
      bg={bg ?? null}
      selection={selection}
      bubble={selectedBubble}
      anchors={frame?.bubbleContext.anchors ?? new Map()}
      textFocus={textFocus}
      cameraSelected={cameraSelected}
      skyRow={skyRow}
      face={face}
      arm={arm}
      holds={holds}
      onChangeTarget={() => arm && changeTarget(arm)}
      placeAfter={(hold) =>
        bg && hold.end < Infinity
          ? holdsAt(scene.actors, holds, rigOf, bg.background, hold.end).rest(
              hold.prop,
            ).at
          : null
      }
      t={t}
      onEditBubble={(fn, run) => {
        if (!selectedBubble) return;
        editBubble(selectedBubble.id, fn, run);
        // The user can attach the bubble to a collapsed actor.
        const { actorId } = fn(selectedBubble);
        if (actorId && actorId !== selectedBubble.actorId)
          collapse([actorId], false);
      }}
      duration={duration}
      fps={FPS}
      onEdit={(fn, run) => editScene(fn, run)}
      onSeek={playback.seek}
      onClipChanged={(action, run) => {
        setAddingPoint(false);
        const moves = selectedKind && isMoving(selectedKind, action.clip);
        if (moves && !action.path?.length) startNewWalk(action.id, run);
      }}
      pickedPoint={pickedPoint}
      onPickPoint={pickPoint}
      cast={cast}
      onEditMember={(id) => setCastDialog({ type: 'member', id })}
      onCastFromActor={(actorId) =>
        setCastDialog({ type: 'fromActor', actorId })
      }
      attached={attached}
      onAttach={setAttached}
      onClose={() => setPaneOpen(false)}
    />
  );

  const toggleLibrary = (tab: LibraryTab) =>
    setLibrary((open) => (open === tab ? null : tab));

  return (
    <div className="editor">
      <header className="editor-header">
        <Link
          to="/"
          className="icon-button"
          aria-label={tr('editor.home')}
          title={tr('editor.home')}
        >
          <BackIcon />
        </Link>
        <CartoonTitle cartoon={cartoon} saveState={doc.saveState} />
        <div className="spacer" />
        <PreviewButton cartoonId={cartoon.id} frame={bg && { scene, bg, t }} />
        <SharingButton cartoon={cartoon} />
        <IconButton
          label="editor.undo"
          onClick={doc.canUndo ? undo : undefined}
        >
          <UndoIcon />
        </IconButton>
        <IconButton
          label="editor.redo"
          onClick={doc.canRedo ? doc.redo : undefined}
        >
          <RedoIcon />
        </IconButton>
        <div className="divider" />
        <Link
          to="/cartoons/$cartoonId"
          params={{ cartoonId: cartoon.id }}
          className="button primary small"
          // The player shows the edits that are not saved yet. Leaving the
          // editor saves them.
          onClick={() =>
            queryClient.setQueryData(
              contentQuery(cartoon.id).queryKey,
              (old) => old && { ...old, content: contentToLeave() },
            )
          }
        >
          <PlayIcon size={16} />
          {tr('editor.watch')}
        </Link>
      </header>

      <div className="editor-body" style={{ minHeight: MIN_STAGE_AREA_HEIGHT }}>
        <nav className="tool-rail" aria-label={tr('editor.library')}>
          <IconButton
            label="editor.cast"
            pressed={library === 'cast'}
            onClick={bg ? () => toggleLibrary('cast') : undefined}
          >
            <CastIcon />
          </IconButton>
          <IconButton
            label="editor.characters"
            pressed={library === 'character'}
            onClick={bg ? () => toggleLibrary('character') : undefined}
          >
            <CharacterIcon />
          </IconButton>
          <IconButton
            label="editor.props"
            pressed={library === 'prop'}
            onClick={bg ? () => toggleLibrary('prop') : undefined}
          >
            <PropIcon />
          </IconButton>
          <IconButton
            label="editor.backgrounds"
            pressed={library === 'background'}
            onClick={() => toggleLibrary('background')}
          >
            <BackgroundIcon />
          </IconButton>
          <IconButton
            label="editor.speechBubble"
            pressed={bubbleTool}
            onClick={
              bg
                ? () => {
                    // The next tap adds a bubble, not a point of a walk.
                    if (!bubbleTool) leaveWalk();
                    setBubbleTool(!bubbleTool);
                    setLibrary(null);
                  }
                : undefined
            }
          >
            <BubbleIcon />
          </IconButton>
          <IconButton label="editor.sounds">
            <SoundIcon />
          </IconButton>
        </nav>
        <div
          className={timelineOpen ? 'stage-area' : 'stage-area with-time-bar'}
        >
          {bg && frame ? (
            <EditorStage
              scene={scene}
              bg={bg}
              selectedActor={
                selection?.actorId ?? face?.actorId ?? arm?.actorId ?? null
              }
              selectedBubble={selectedBubble?.id ?? null}
              bubbleTool={bubbleTool}
              frame={frame}
              choices={
                // An undo can take away the actor.
                !hands || !handActor
                  ? null
                  : hands.mode === 'pick'
                    ? propsToPick(
                        scene,
                        { bg: bg.background, rigOf },
                        holds,
                        hands.actorId,
                        t,
                      )
                    : hands.mode === 'point'
                      ? scene.actors
                          .filter((a) => a.id !== hands.actorId)
                          .map((a) => a.id)
                      : takers(
                          scene,
                          { bg: bg.background, rigOf },
                          hands.actorId,
                        )
              }
              onChoose={choose}
              walk={playback.playing ? null : walk}
              adding={adding}
              pickedPoint={pickedPoint}
              onSelect={(actorId) =>
                select(actorId ? { actorId, actionId: null } : null)
              }
              onSelectBubble={selectBubbleById}
              onEditBubbleText={(id) => {
                const bubble = scene.bubbles?.find((b) => b.id === id);
                if (bubble) editBubbleText(bubble);
              }}
              onAddBubble={(place) => {
                const bubble: Bubble = newBubble(
                  newId(),
                  now(),
                  place.at,
                  place.attach,
                );
                editScene((s) => addBubble(s, bubble));
                setBubbleTool(false);
                editBubbleText(bubble);
              }}
              onMoveBubble={(id, at, run) =>
                editBubble(id, (b) => ({ ...b, at }), run)
              }
              onMoveTail={(id, tailTip, run) =>
                editBubble(id, (b) => ({ ...b, tailTip }), run)
              }
              onMoveActor={(id, d, to, run) => {
                const p = frame.actors.find((a) => a.actor.id === id);
                // A prop that somebody has put down moves to another place to
                // put it, and one in a hand moves with its holder.
                if (p?.putBy) {
                  const hold = p.putBy;
                  editScene((s) => setPutPlace(s, hold, to), run);
                  return;
                }
                const moved = p?.hold?.holder.id ?? id;
                editScene(
                  (s) => updateActor(s, moved, (a) => moveActor(a, d)),
                  run,
                );
              }}
              onPickPoint={pickPoint}
              onAddPoint={addWalkPoint}
              onMovePoint={(key, at, run) =>
                editPoint(key, (path, i) => movePoint(path, i, at), run)
              }
              onMergePoint={(key, into, run) => {
                // The run starts from the path before the drag, so the drag
                // and the merge are one step of undo.
                editPoint(key, removePoint, run);
                setPickedKey(into);
              }}
              onRevert={doc.revert}
              cameraSelected={cameraSelected}
              cameraMoving={holder.moving}
              cameraEntry={holder.entry?.id ?? null}
              onSelectCamera={selectCamera}
              onCameraView={(entry, view, run) =>
                editScene(
                  (s) => setCameraView(s, bg.background, entry, view),
                  run,
                )
              }
              onTouch={() => playback.setPlaying(false)}
              toolbar={toolbar}
              covered={paneOpen && !attached ? PANE_COVER : 0}
            />
          ) : (
            <div className="stage" aria-label={tr('editor.stage')}>
              <span className="stage-ground" />
              <p className="stage-hint">{tr('editor.emptyScene')}</p>
            </div>
          )}
          {library && (
            <LibraryPanel
              tab={library}
              background={scene.background}
              cast={cast}
              onAdd={addActor}
              onNewMember={newMember}
              onEditMember={(id) => setCastDialog({ type: 'member', id })}
              onBackground={setBackground}
              onClose={() => setLibrary(null)}
            />
          )}
          {paneOpen && !attached
            ? pane
            : !paneOpen && (
                <div className="pane-toggle">
                  <IconButton
                    label="properties.show"
                    onClick={() => setPaneOpen(true)}
                  >
                    <PropertiesIcon />
                  </IconButton>
                </div>
              )}
          {!timelineOpen && (
            <TimeBar
              t={t}
              duration={duration}
              playing={playback.playing}
              besidePane={paneOpen && !attached}
              onSeek={playback.seek}
              onPlay={play}
              onShow={() => setTimelineOpen(true)}
            />
          )}
        </div>
        {paneOpen && attached && pane}
      </div>

      {timelineOpen && (
        <TimelineGrip
          onHeight={setTimelineHeight}
          onDone={(h) => localStorage.setItem(TIMELINE_HEIGHT_KEY, String(h))}
        />
      )}
      <Timeline
        // Hidden, not removed, so that it keeps its zoom and scroll.
        hidden={!timelineOpen}
        height={timelineHeight}
        onHide={() => setTimelineOpen(false)}
        scene={scene}
        cast={cast}
        background={bg?.background ?? null}
        sceneNumber={index}
        sceneCount={scenes.length}
        onScene={openScene}
        onAddScene={addScene}
        onRemoveScene={() => setRemoving(true)}
        duration={duration}
        t={t}
        fps={FPS}
        playing={playback.playing}
        onPlay={play}
        onSeek={playback.seek}
        onStep={playback.step}
        selection={selection}
        onSelect={select}
        onMoveBlock={(actorId, actionId, at, run) => {
          // Each move of a drag starts from the scene before the drag.
          editScene(
            (s) => moveBlock(s, actorId, actionId, at, lengthOf(s)).scene,
            run,
          );
          playback.seek(moveBlock(scene, actorId, actionId, at, duration).t);
        }}
        onMoveStart={(actorId, actionId, at, run) => {
          editScene(
            (s) => updateActions(s, actorId, (a) => moveStart(a, actionId, at)),
            run,
          );
          const moved = moveStart(actionsOf(scene, actorId), actionId, at);
          playback.seek(moved.find((a) => a.id === actionId)?.t ?? at);
        }}
        onLength={(v, run) => editScene((s) => setLength(s, v), run)}
        selectedBubble={selectedBubble?.id ?? null}
        onSelectBubble={selectBubbleById}
        onMoveBubble={(id, at, run) => {
          editBubble(id, (b) => ({ ...b, t: savedTime(at) }), run);
          playback.seek(at);
        }}
        onBubbleLength={(id, v, run) =>
          editBubble(id, (b) => ({ ...b, length: savedTime(v) }), run)
        }
        collapsed={collapsed}
        onCollapse={collapse}
        onRevert={doc.revert}
        face={face}
        onSelectFace={(sel, at) => {
          selectFace(sel);
          playback.seek(at);
        }}
        onTalkDrag={(actorId, id, part, at, run) => {
          const drag = (talks: TalkSpan[]) => dragTalk(talks, id, part, at);
          editScene((s) => updateTalks(s, actorId, drag), run);
          const moved = drag([...talksOf(scene, actorId)]).find(
            (m) => m.id === id,
          );
          if (moved)
            playback.seek(part === 'end' ? moved.t + moved.length : moved.t);
        }}
        onExpressionDrag={(actorId, id, at, run) => {
          const move = (l: Expression[]) => moveExpression(l, id, at);
          editScene((s) => updateExpressions(s, actorId, move), run);
          const moved = move([...expressionsOf(scene, actorId)]);
          playback.seek(moved.find((m) => m.id === id)?.t ?? at);
        }}
        holds={holds}
        arm={arm}
        onSelectArm={(sel, at) => {
          selectArm(sel);
          playback.seek(at);
        }}
        onArmDrag={(actorId, id, part, at, run) => {
          editScene(
            (s) => updateArms(s, actorId, (l) => dragArm(l, id, part, at)),
            run,
          );
          const moved = dragArm(armsOf(scene, actorId), id, part, at).find(
            (a) => a.id === id,
          );
          if (moved)
            playback.seek(
              part === 'end' ? moved.t + (moved.length ?? 0) : moved.t,
            );
        }}
        cameraSelected={cameraSelected}
        onSelectCamera={(at) => {
          selectCamera();
          if (at !== undefined) playback.seek(at);
        }}
        skyRow={skyRow}
        onSelectSkyRow={(row, at) => {
          selectSkyRow(row);
          if (at !== undefined) playback.seek(at);
        }}
        onChangeDrag={(row, id, part, at, run) => {
          editScene((s) => dragChange(s, row, id, part, at), run);
          const moved = changesOf(
            dragChange(scene, row, id, part, at),
            row,
          ).find((c) => c.id === id);
          if (moved)
            playback.seek(part === 'start' ? moved.t : moved.t + moved.length);
        }}
        onCameraDrag={(id, part, at, run) => {
          editScene((s) => dragCameraEntry(s, id, part, at), run);
          const moved = dragCameraEntry(
            scene,
            id,
            part,
            at,
          ).camera?.entries.find((m) => m.id === id);
          // The playhead goes to the view that the user is likely to check.
          if (moved)
            playback.seek(
              part === 'start' ? moved.t : moved.t + (moved.length ?? 0),
            );
        }}
      />
      <SaveProblem
        cartoonId={cartoon.id}
        state={doc.saveState}
        onKeepMine={doc.keepMine}
        onLoadSaved={doc.loadSaved}
        onRetry={doc.retry}
      />
      {castDialog?.type === 'member' &&
        (() => {
          const member = cast.find((m) => m.id === castDialog.id);
          // An undo can take the cast member away.
          if (!member) return null;
          return (
            <CastMemberDialog
              member={member}
              content={doc.content}
              onEdit={doc.edit}
              onRemove={() => {
                doc.edit((c) => removeCastMember(c, member.id));
                setCastDialog(null);
              }}
              onClose={() => setCastDialog(null)}
            />
          );
        })()}
      {castDialog?.type === 'fromActor' &&
        (() => {
          const actor = scene.actors.find((a) => a.id === castDialog.actorId);
          if (!actor) return null;
          return (
            <FromActorDialog
              initialName={names.asset(actor.asset)}
              onCreate={(name) => makeFromActor(actor.id, name)}
              onClose={() => setCastDialog(null)}
            />
          );
        })()}
      {removing && (
        <Dialog
          title={tr('editor.removeSceneTitle', { n: index + 1 })}
          onClose={() => setRemoving(false)}
        >
          <p className="muted">{tr('editor.removeSceneInfo')}</p>
          <div className="row end">
            <button
              type="button"
              className="button"
              onClick={() => setRemoving(false)}
            >
              {tr('cancel')}
            </button>
            <button
              type="button"
              className="button danger"
              onClick={removeOpenScene}
            >
              {tr('editor.removeSceneConfirm')}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
