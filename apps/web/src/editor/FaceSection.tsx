// The talk spans and the expressions in the properties pane: the start and
// the length of a talk span, and the kind, the strength and the start of an
// expression.
import {
  type CastMember,
  EXPRESSION_KINDS,
  type Scene,
} from '@toonhouse/model';
import { type CastScene, strengthOf } from '@toonhouse/renderer';

import { ExpressionIcon } from '../components/icons.tsx';
import { useI18n } from '../i18n/index.tsx';
import {
  dragTalk,
  expressionsOf,
  type FaceSelection,
  moveExpression,
  setKind,
  setStrength,
  setTalkLength,
  talksOf,
  updateExpressions,
  updateTalks,
} from './faceEdit.ts';
import { useNames } from './names.ts';
import { NumberField } from './NumberField.tsx';

interface Props {
  scene: CastScene;
  cast: readonly CastMember[];
  selection: FaceSelection;
  onEdit(fn: (scene: Scene) => Scene): void;
  onSeek(t: number): void;
}

export function FaceSection(props: Props) {
  return props.selection.kind === 'talk' ? (
    <TalkSection {...props} />
  ) : (
    <ExpressionSection {...props} />
  );
}

function ExpressionSection(props: Props) {
  const { tr } = useI18n();
  const names = useNames();
  const { scene, selection } = props;
  const { actorId, id } = selection;
  const mark = expressionsOf(scene, actorId).find((e) => e.id === id);
  if (!mark) return null;
  const edit = (fn: Parameters<typeof updateExpressions>[2]) =>
    props.onEdit((s) => updateExpressions(s, actorId, fn));
  return (
    <div className="pane-section">
      <h3>{tr('face.expression')}</h3>
      <p className="muted small">
        {tr('face.expressionHint', {
          name: names.actors(scene, props.cast).get(actorId) ?? '',
        })}
      </p>
      <div
        className="expression-choices"
        role="group"
        aria-label={tr('face.expression')}
      >
        {EXPRESSION_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            aria-pressed={mark.kind === kind}
            onClick={() => edit((list) => setKind(list, id, kind))}
          >
            <ExpressionIcon kind={kind} size={22} />
            {tr(`expression.${kind}`)}
          </button>
        ))}
      </div>
      {mark.kind !== 'neutral' && (
        <NumberField
          label={tr('face.strength')}
          value={Math.round(strengthOf(mark) * 100)}
          step={10}
          decimals={0}
          unit="%"
          onChange={(v) => edit((list) => setStrength(list, id, v / 100))}
        />
      )}
      <NumberField
        label={tr('properties.start')}
        value={mark.t}
        step={0.1}
        decimals={2}
        unit={tr('properties.seconds')}
        onChange={(v, closed) => {
          const moved = moveExpression(expressionsOf(scene, actorId), id, v);
          edit(() => moved);
          if (!closed) props.onSeek(moved.find((e) => e.id === id)?.t ?? v);
        }}
      />
    </div>
  );
}

function TalkSection(props: Props) {
  const { tr } = useI18n();
  const names = useNames();
  const { scene, selection } = props;
  const { actorId, id } = selection;
  const span = talksOf(scene, actorId).find((s) => s.id === id);
  if (!span) return null;
  const edit = (fn: Parameters<typeof updateTalks>[2]) =>
    props.onEdit((s) => updateTalks(s, actorId, fn));
  return (
    <div className="pane-section">
      <h3>{tr('face.talking')}</h3>
      <p className="muted small">
        {tr('face.talkHint', {
          name: names.actors(scene, props.cast).get(actorId) ?? '',
        })}
      </p>
      <NumberField
        label={tr('properties.start')}
        value={span.t}
        step={0.1}
        decimals={2}
        unit={tr('properties.seconds')}
        onChange={(v, closed) => {
          const moved = dragTalk(talksOf(scene, actorId), id, 'block', v);
          edit(() => moved);
          // The playhead stays with the new selection.
          if (!closed) props.onSeek(moved.find((s) => s.id === id)?.t ?? v);
        }}
      />
      <NumberField
        label={tr('face.talkLength')}
        value={span.length}
        step={0.5}
        decimals={2}
        unit={tr('properties.seconds')}
        onChange={(v) => edit((talks) => setTalkLength(talks, id, v))}
      />
    </div>
  );
}
