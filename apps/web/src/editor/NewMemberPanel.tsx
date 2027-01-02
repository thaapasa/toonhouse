// The library panel where the user picks the character or the prop of a new
// cast member.
import { useState } from 'react';

import { useI18n } from '../i18n/index.tsx';
import { CHARACTERS, PROPS, type RigAsset } from '../library/index.ts';
import { useNames } from './names.ts';
import { PanelHead } from './PanelHead.tsx';
import { RigPicture } from './RigPicture.tsx';

export function NewMemberPanel(props: {
  onPick(asset: RigAsset): void;
  onClose(): void;
  onBack?: () => void;
}) {
  const { tr } = useI18n();
  const names = useNames();
  const [kind, setKind] = useState<RigAsset['kind']>('character');
  return (
    <section className="library-panel" aria-label={tr('editor.cast')}>
      <PanelHead
        title={tr('cast.new')}
        onClose={props.onClose}
        onBack={props.onBack}
      />
      <div className="segmented kinds" role="group" aria-label={tr('cast.new')}>
        {(['character', 'prop'] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
          >
            {tr(k === 'character' ? 'editor.characters' : 'editor.props')}
          </button>
        ))}
      </div>
      <div className="library-grid">
        {(kind === 'character' ? CHARACTERS : PROPS).map((r) => (
          <button
            key={r.id}
            type="button"
            className="library-item"
            onClick={() => props.onPick(r)}
          >
            <RigPicture asset={r} prefix={`new-${r.kind}-${r.id}`} />
            {names.asset(r)}
          </button>
        ))}
      </div>
      <p className="muted small">{tr('cast.newHint')}</p>
    </section>
  );
}
