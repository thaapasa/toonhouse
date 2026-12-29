import {
  EXPRESSION_KINDS,
  MAX_EXPRESSION_STRENGTH,
  type Rig,
} from '@toonhouse/model';

import { expressionFields, faceFields } from '../faceTuning.ts';
import { useI18n } from '../i18n/index.tsx';
import type { FaceLocation } from '../location.ts';
import { TuneRow } from './TuningPanel.tsx';

interface Props {
  rig: Rig;
  onRig(rig: Rig): void;
  preview: FaceLocation;
  onPreview(preview: FaceLocation): void;
}

/**
 * Previews each expression on the character, with and without talking, and
 * tunes the brow, a drawn eye, the mouth and how the picked expression looks.
 */
export function FacePanel({ rig, onRig, preview, onPreview }: Props) {
  const { tr } = useI18n();
  if (rig.kind === 'prop') {
    return <div className="hint">{tr('faceNone')}</div>;
  }
  const fields = faceFields(rig);
  const row = (f: (typeof fields)[number]) => (
    <TuneRow key={f.id} rig={rig} field={f} onRig={onRig} />
  );
  return (
    <>
      <section className="inspector-section">
        <div className="section-title">{tr('facePreview')}</div>
        <div className="expression-buttons" role="group">
          {EXPRESSION_KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              className="button"
              aria-pressed={preview.kind === kind}
              onClick={() => onPreview({ ...preview, kind })}
            >
              {tr(`expression.${kind}`)}
            </button>
          ))}
        </div>
        <div className="tune-row">
          <label className="tune-label" htmlFor="face-strength">
            {tr('faceStrength')}
          </label>
          <input
            type="range"
            aria-label={tr('faceStrength')}
            min={0}
            max={MAX_EXPRESSION_STRENGTH * 100}
            step={5}
            value={preview.strength}
            onChange={(e) =>
              onPreview({ ...preview, strength: Number(e.target.value) })
            }
          />
          <input
            id="face-strength"
            className="tune-number"
            type="number"
            min={0}
            max={MAX_EXPRESSION_STRENGTH * 100}
            step={5}
            value={preview.strength}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (e.target.value !== '' && Number.isFinite(v)) {
                onPreview({
                  ...preview,
                  strength: Math.min(
                    MAX_EXPRESSION_STRENGTH * 100,
                    Math.max(0, v),
                  ),
                });
              }
            }}
          />
          <button
            type="button"
            className="tune-reset"
            disabled={preview.strength === 100}
            title={tr('tuneReset', { value: 100 })}
            aria-label={tr('tuneReset', { value: 100 })}
            onClick={() => onPreview({ ...preview, strength: 100 })}
          >
            ↺
          </button>
        </div>
        <div className="expression-buttons">
          <button
            type="button"
            className="button"
            aria-pressed={preview.talking}
            onClick={() => onPreview({ ...preview, talking: !preview.talking })}
          >
            {tr('faceTalking')}
          </button>
        </div>
        <div className="hint">{tr('facePreviewHint')}</div>
      </section>

      <section className="inspector-section">
        <div className="section-title">
          {tr('faceExpression', { name: tr(`expression.${preview.kind}`) })}
        </div>
        {expressionFields(rig, preview.kind).map(row)}
        <div className="hint">{tr('faceExpressionHint')}</div>
      </section>

      <div className="shared-values">
        <div className="shared-values-title">{tr('faceShared')}</div>
        <div className="hint">{tr('faceSharedHint')}</div>
      </div>

      {fields.some((f) => f.group === 'brow') && (
        <section className="inspector-section">
          <div className="section-title">{tr('faceBrow')}</div>
          {fields.filter((f) => f.group === 'brow').map(row)}
          <div className="hint">{tr('faceBrowHint')}</div>
        </section>
      )}

      <section className="inspector-section">
        <div className="section-title">{tr('faceEyeBase')}</div>
        {fields.filter((f) => f.group === 'eyeBase').map(row)}
        <div className="hint">{tr('faceEyeBaseHint')}</div>
      </section>

      {fields.some((f) => f.group === 'eye') && (
        <section className="inspector-section">
          <div className="section-title">{tr('faceEye')}</div>
          {fields.filter((f) => f.group === 'eye').map(row)}
          <div className="hint">{tr('faceEyeHint')}</div>
        </section>
      )}

      {fields.some((f) => f.group === 'mouth') && (
        <section className="inspector-section">
          <div className="section-title">{tr('faceMouth')}</div>
          {fields.filter((f) => f.group === 'mouth').map(row)}
          <div className="hint">{tr('faceMouthHint')}</div>
        </section>
      )}
    </>
  );
}
