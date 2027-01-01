// An arm action in the properties pane: the hand, the times, how the arm carries
// a prop and where it puts it, and what it points at.
import type {
  ArmAction,
  CastMember,
  Gesture,
  HoldPose,
  PropRig,
  Pt,
  Scene,
} from '@toonhouse/model';
import {
  type CastScene,
  gripsOf,
  type Hold,
  holdPose,
} from '@toonhouse/renderer';

import { isTextKey, type TextKey, useI18n } from '../i18n/index.tsx';
import { rigAsset } from '../library/index.ts';
import {
  type ArmSelection,
  armsOf,
  canUseHand,
  dragArm,
  setArmLength,
  setTarget,
  updateArms,
  updateHold,
} from './armEdit.ts';
import { useNames } from './names.ts';
import { NumberField } from './NumberField.tsx';
import { savedPoint } from './sceneEdit.ts';

const HINTS: Record<Exclude<ArmAction['type'], 'gesture'> | Gesture, TextKey> =
  {
    hold: 'hands.holdHint',
    wave: 'hands.waveHint',
    point: 'hands.pointHint',
    raise: 'hands.raiseHint',
    hip: 'hands.freeHint',
    think: 'hands.freeHint',
  };

const POSES: readonly HoldPose[] = ['up', 'front', 'hang', 'staff'];

interface Props {
  scene: CastScene;
  cast: readonly CastMember[];
  selection: ArmSelection;
  /** The holds of the scene, for when and where they end. */
  holds: readonly Hold[];
  /** Where the prop of a hold stands after it. */
  placeAfter(hold: Hold): { x: number; y: number } | null;
  /** Starts to choose another target for the pointing on the stage. */
  onChangeTarget(): void;
  onEdit(fn: (scene: Scene) => Scene): void;
  onSeek(t: number): void;
}

export function ArmSection(props: Props) {
  const { tr } = useI18n();
  const names = useNames();
  const { scene, selection } = props;
  const { actorId, id } = selection;
  const arms = armsOf(scene, actorId);
  const arm = arms.find((a) => a.id === id);
  if (!arm) return null;
  const actors = names.actors(scene, props.cast);
  const edit = (fn: (arms: readonly ArmAction[]) => ArmAction[]) =>
    props.onEdit((s) => updateArms(s, actorId, fn));
  const hold = props.holds.find(
    (h) => h.holder.id === actorId && h.action.id === id,
  );
  return (
    <div className="pane-section">
      <h3>
        {arm.type === 'hold'
          ? tr('hands.holding', { prop: names.arm(arm, actors) })
          : names.arm(arm, actors)}
      </h3>
      <p className="muted small">
        {tr(HINTS[arm.type === 'gesture' ? arm.gesture : arm.type], {
          name: actors.get(actorId) ?? '',
        })}
      </p>
      <div className="pane-row">
        <span>{tr('hands.hand')}</span>
        <div className="segmented" role="group" aria-label={tr('hands.hand')}>
          {(['near', 'far'] as const).map((hand) => (
            <button
              key={hand}
              type="button"
              aria-pressed={arm.hand === hand}
              // Two actions of a hand at once would end each other.
              disabled={arm.hand !== hand && !canUseHand(arms, arm, hand)}
              onClick={() =>
                edit((l) => l.map((a) => (a.id === id ? { ...a, hand } : a)))
              }
            >
              {tr(hand === 'near' ? 'hands.near' : 'hands.far')}
            </button>
          ))}
        </div>
      </div>
      <NumberField
        label={tr('properties.start')}
        value={arm.t}
        step={0.1}
        decimals={2}
        unit={tr('properties.seconds')}
        onChange={(v, closed) => {
          const moved = dragArm(arms, id, 'block', v);
          edit(() => moved);
          if (!closed) props.onSeek(moved.find((a) => a.id === id)?.t ?? v);
        }}
      />
      {arm.length === undefined ? (
        <div className="pane-row">
          <span>{tr('hands.untilEnd')}</span>
          <button
            type="button"
            className="button small"
            onClick={() => edit((l) => setArmLength(l, id, 5))}
          >
            {tr('hands.setEnd')}
          </button>
        </div>
      ) : (
        <>
          <NumberField
            label={tr('hands.length')}
            value={arm.length}
            step={0.5}
            decimals={2}
            unit={tr('properties.seconds')}
            onChange={(v) => edit((l) => setArmLength(l, id, v))}
          />
          {arm.type === 'hold' && (
            <div className="pane-row">
              <span />
              <button
                type="button"
                className="button small"
                onClick={() => edit((l) => setArmLength(l, id, undefined))}
              >
                {tr('hands.keep')}
              </button>
            </div>
          )}
        </>
      )}
      {arm.type === 'point' && (
        <div className="pane-row">
          <span />
          <button
            type="button"
            className="button small"
            onClick={props.onChangeTarget}
          >
            {tr('hands.changeTarget')}
          </button>
        </div>
      )}
      {arm.type === 'point' && 'at' in arm.target && (
        <>
          <h4>{tr('hands.pointPlace')}</h4>
          <PlaceFields
            at={arm.target.at}
            onChange={(at) => edit((l) => setTarget(l, id, { at }))}
          />
        </>
      )}
      {hold && <HoldFields {...props} hold={hold} edit={edit} />}
    </div>
  );
}

function HoldFields(
  props: Props & {
    hold: Hold;
    edit(fn: (arms: readonly ArmAction[]) => ArmAction[]): void;
  },
) {
  const { tr } = useI18n();
  const { hold, edit } = props;
  const { action } = hold;
  const { id } = action;
  const rig = rigAsset(hold.prop.asset)?.rig as PropRig | undefined;
  if (!rig) return null;
  const grips = gripsOf(rig);
  const place = hold.given ? null : props.placeAfter(hold);
  /** Sets a field, or takes it away with an empty value. */
  const choose = (key: 'grip' | 'pose', value: string) =>
    edit((l) =>
      updateHold(l, id, (h) => {
        const rest = { ...h };
        delete rest[key];
        return value === '' ? rest : { ...rest, [key]: value };
      }),
    );
  const gripName = (grip: string) => {
    const key = `grip.${grip}`;
    return isTextKey(key) ? tr(key) : grip;
  };
  return (
    <>
      <div className="pane-row">
        <label htmlFor="hold-pose">{tr('hands.pose')}</label>
        <select
          id="hold-pose"
          className="pane-select"
          value={action.pose ?? ''}
          onChange={(e) => choose('pose', e.target.value)}
        >
          <option value="">
            {tr('hands.usual', { name: tr(`hands.pose.${holdPose(rig)}`) })}
          </option>
          {POSES.map((p) => (
            <option key={p} value={p}>
              {tr(`hands.pose.${p}`)}
            </option>
          ))}
        </select>
      </div>
      {grips.length > 1 && (
        <div className="pane-row">
          <label htmlFor="hold-grip">{tr('hands.grip')}</label>
          <select
            id="hold-grip"
            className="pane-select"
            value={action.grip ?? ''}
            onChange={(e) => choose('grip', e.target.value)}
          >
            <option value="">{tr('hands.gripAuto')}</option>
            {grips.map((g) => (
              <option key={g.id} value={g.id}>
                {gripName(g.id)}
              </option>
            ))}
          </select>
        </div>
      )}
      {place && (
        <>
          <h4>{tr('hands.putPlace')}</h4>
          <PlaceFields
            at={place}
            onChange={(to) =>
              edit((l) => updateHold(l, id, (h) => ({ ...h, to })))
            }
          />
        </>
      )}
    </>
  );
}

/** The two fields of a point on the ground layer. */
function PlaceFields({ at, onChange }: { at: Pt; onChange(at: Pt): void }) {
  const { tr } = useI18n();
  return (['x', 'y'] as const).map((axis) => (
    <NumberField
      key={axis}
      label={tr(`properties.${axis}`)}
      value={at[axis]}
      step={10}
      decimals={1}
      onChange={(v) => onChange(savedPoint({ ...at, [axis]: v }))}
    />
  ));
}
