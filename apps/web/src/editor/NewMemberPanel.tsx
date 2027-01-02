// The library panel where the user picks the character or the prop of a new
// cast member.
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
  return (
    <section className="library-panel" aria-label={tr('editor.cast')}>
      <PanelHead
        title={tr('cast.new')}
        onClose={props.onClose}
        onBack={props.onBack}
      />
      <p className="muted small">{tr('cast.newHint')}</p>
      {(
        [
          { title: 'editor.characters', list: CHARACTERS },
          { title: 'editor.props', list: PROPS },
        ] as const
      ).map(({ title, list }) => (
        <div key={title} className="library-group">
          <h3>{tr(title)}</h3>
          <div className="library-grid">
            {list.map((r) => (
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
        </div>
      ))}
    </section>
  );
}
