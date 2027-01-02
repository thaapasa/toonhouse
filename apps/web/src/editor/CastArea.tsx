// The cast view: the area of the editor where the user sees the whole cast in
// a line-up, and one cast member up close to change it.
import { Navigate, useNavigate } from '@tanstack/react-router';
import type { Cartoon } from '@toonhouse/api';
import { useEffect, useEffectEvent, useState } from 'react';

import { CastIcon, PlusIcon } from '../components/icons.tsx';
import { useI18n } from '../i18n/index.tsx';
import type { RigAsset } from '../library/index.ts';
import {
  addCastMember,
  newCastMember,
  removeCastMember,
  updateCastMember,
  withScale,
} from './castEdit.ts';
import { EditorHeader } from './EditorHeader.tsx';
import { editorCommand, isTyping } from './keys.ts';
import { castOrder } from './lineUp.ts';
import { LineUp, type LineUpView } from './LineUp.tsx';
import { MemberView } from './MemberView.tsx';
import { useNames } from './names.ts';
import { NewMemberPanel } from './NewMemberPanel.tsx';
import { togglePack } from './packEdit.ts';
import type { CartoonContentState } from './useCartoonContent.ts';

export function CastArea(props: {
  cartoon: Cartoon;
  doc: CartoonContentState;
  /** The cast member in the address, to show up close. */
  memberId: string | undefined;
}) {
  const { cartoon, doc, memberId } = props;
  const cartoonId = cartoon.id;
  const { tr } = useI18n();
  const names = useNames();
  const cast = doc.content.cast ?? [];
  const [selected, setSelected] = useState<string | null>(null);
  const [lineUp, setLineUp] = useState<LineUpView>({ zoomed: null, pin: null });
  // Whether the library panel is open, to pick a new cast member.
  const [adding, setAdding] = useState(false);
  // The zoom of the line-up that the open cast member grows from.
  const [openFrom, setOpenFrom] = useState<number | null>(null);
  const navigate = useNavigate();
  const open = cast.find((m) => m.id === memberId);
  // The line-up shows which one was open.
  if (open && selected !== open.id) setSelected(open.id);
  const order = castOrder(cast);
  const index = open ? order.indexOf(open) : -1;
  const previous = open && order[index - 1];
  const next = open && order[index + 1];

  const openMember = (id: string) =>
    void navigate({
      to: '/cartoons/$cartoonId/edit/cast/$memberId',
      params: { cartoonId, memberId: id },
    });
  const openLineUp = () =>
    void navigate({
      to: '/cartoons/$cartoonId/edit/cast',
      params: { cartoonId },
    });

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
    else if (command === 'cancel' && open) openLineUp();
    else if (command === 'cancel' && adding) setAdding(false);
    else if (command === 'back' && previous) {
      if (!e.repeat) openMember(previous.id);
    } else if (command === 'forward' && next) {
      if (!e.repeat) openMember(next.id);
    } else return;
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
      {memberId !== undefined && !open && (
        // The address is wrong, or the user removed the cast member or undid
        // its adding. The line-up takes its place in the history of the
        // browser, so that the back button doesn't come back here.
        <Navigate
          to="/cartoons/$cartoonId/edit/cast"
          params={{ cartoonId }}
          replace
        />
      )}
      <main className="cast-area" aria-label={tr('editor.areaCast')}>
        {open ? (
          <MemberView
            key={open.id}
            cartoonId={cartoonId}
            member={open}
            content={doc.content}
            onEdit={doc.edit}
            onRemove={() => doc.edit((c) => removeCastMember(c, open.id))}
            previous={previous}
            next={next}
            openFrom={openFrom}
            onOpened={() => setOpenFrom(null)}
          />
        ) : (
          <>
            {cast.length > 0 ? (
              <LineUp
                cast={cast}
                selected={selected}
                onSelect={setSelected}
                onOpen={(id, zoom) => {
                  setAdding(false);
                  setOpenFrom(zoom);
                  openMember(id);
                }}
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
              <NewMemberPanel
                onPick={add}
                onClose={() => setAdding(false)}
                packsOff={doc.content.packsOff ?? []}
                onTogglePack={(pack) => doc.edit((c) => togglePack(c, pack))}
              />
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
          </>
        )}
      </main>
    </div>
  );
}
