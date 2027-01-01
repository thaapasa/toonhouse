import type { PieceChoice, Rig } from '@toonhouse/model';
import { pickedOption, pieceSettings } from '@toonhouse/renderer';

import { isTextKey, useI18n } from '../i18n/index.tsx';

/** Picks an option for each piece setting of the rig, to preview it. */
export function PiecePanel(props: {
  rig: Rig;
  choice: PieceChoice;
  onChoice(choice: PieceChoice): void;
}) {
  const { choice, onChoice } = props;
  const { tr } = useI18n();
  const text = (key: string, fallback: string) =>
    isTextKey(key) ? tr(key) : fallback;
  return pieceSettings(props.rig).map((s) => (
    <section key={s.id} className="inspector-section">
      <div className="section-title">{text(`pieceSetting.${s.id}`, s.id)}</div>
      <div className="segmented" role="group">
        {s.options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={o === pickedOption(s, choice)}
            onClick={() => onChoice({ ...choice, [s.id]: o.id })}
          >
            {text(`pieceOption.${s.id}.${o.id}`, o.id)}
          </button>
        ))}
      </div>
    </section>
  ));
}
