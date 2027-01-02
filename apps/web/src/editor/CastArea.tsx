// The cast view: the area of the editor where the user sees the whole cast in
// a line-up and changes it.
import type { Cartoon } from '@toonhouse/api';
import { useEffect, useEffectEvent, useState } from 'react';

import { CastIcon, PlusIcon } from '../components/icons.tsx';
import { useI18n } from '../i18n/index.tsx';
import type { RigAsset } from '../library/index.ts';
import { CastMemberDialog } from './CastDialogs.tsx';
import {
  addCastMember,
  newCastMember,
  removeCastMember,
  updateCastMember,
  withScale,
} from './castEdit.ts';
import { EditorHeader } from './EditorHeader.tsx';
import { editorCommand, isTyping } from './keys.ts';
import { LineUp, type LineUpView } from './LineUp.tsx';
import { useNames } from './names.ts';
import { NewMemberPanel } from './NewMemberPanel.tsx';
import type { CartoonContentState } from './useCartoonContent.ts';

export function CastArea(props: {
  cartoon: Cartoon;
  doc: CartoonContentState;
}) {
  const { cartoon, doc } = props;
  const { tr } = useI18n();
  const names = useNames();
  const cast = doc.content.cast ?? [];
  const [selected, setSelected] = useState<string | null>(null);
  const [lineUp, setLineUp] = useState<LineUpView>({ zoomed: null, pin: null });
  // Whether the library panel is open, to pick a new cast member.
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const open = cast.find((m) => m.id === editing);

  const add = (asset: RigAsset) => {
    const member = newCastMember(asset, names.asset(asset));
    doc.edit((c) => addCastMember(c, member));
    setSelected(member.id);
    setAdding(false);
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    // The dialogs have keys of their own.
    if (isTyping(e.target) || document.querySelector('dialog[open]')) return;
    const command = editorCommand(e);
    if (command === 'undo') doc.undo();
    else if (command === 'redo') doc.redo();
    else if (command === 'cancel' && adding) setAdding(false);
    else return;
    e.preventDefault();
  });
  useEffect(() => {
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="editor">
      <EditorHeader
        cartoon={cartoon}
        doc={doc}
        onUndo={doc.undo}
        contentToLeave={() => doc.content}
        previewFrame={undefined}
      />
      <main className="cast-area" aria-label={tr('editor.areaCast')}>
        {cast.length > 0 ? (
          <LineUp
            cast={cast}
            selected={selected}
            onSelect={setSelected}
            onOpen={setEditing}
            onScale={(id, scale, run) =>
              doc.edit(
                (c) =>
                  updateCastMember(c, id, (m) => ({
                    ...m,
                    settings: withScale(m.settings, scale),
                  })),
                run,
              )
            }
            onRevert={doc.revert}
            state={lineUp}
            onState={setLineUp}
            besidePanel={adding}
          />
        ) : (
          <>
            <div className="cast-floor" />
            {!adding && (
              <div className="cast-empty">
                <CastIcon size={40} />
                <p>{tr('cast.empty')}</p>
                <button
                  type="button"
                  className="button primary"
                  onClick={() => setAdding(true)}
                >
                  <PlusIcon />
                  {tr('cast.new')}
                </button>
              </div>
            )}
          </>
        )}
        {adding ? (
          <NewMemberPanel onPick={add} onClose={() => setAdding(false)} />
        ) : (
          cast.length > 0 && (
            <button
              type="button"
              className="floating-button new-member-button"
              onClick={() => setAdding(true)}
            >
              <PlusIcon />
              {tr('cast.new')}
            </button>
          )
        )}
      </main>
      {open && (
        <CastMemberDialog
          member={open}
          content={doc.content}
          onEdit={doc.edit}
          onRemove={() => {
            doc.edit((c) => removeCastMember(c, open.id));
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
