// The scenes of the cartoon that the editor edits, with undo and redo. The
// saver in saver.ts saves them on the server.
import { useQueryClient } from '@tanstack/react-query';
import type { CartoonContent } from '@toonhouse/model';
import { useCallback, useEffect, useState } from 'react';

import { contentQuery, fetchContent, saveContent } from '../api.ts';
import { saveBeforeReload } from '../update-check.ts';
import {
  applyEdit,
  dropRun,
  type EditRun,
  type History,
  newHistory,
  redoStep,
  revertRun,
  undoStep,
} from './history.ts';
import { clearKeptContent, keepContent } from './keptContent.ts';
import {
  createSaver,
  type Saver,
  type SaverStart,
  type SaveState,
  startState,
} from './saver.ts';

export type { SaveState } from './saver.ts';

/** How many edits undo can go back. */
const HISTORY_LIMIT = 100;

type Clean = (c: CartoonContent) => CartoonContent;

export interface CartoonContentState {
  content: CartoonContent;
  /** Makes an undo step, or with `run`, see `applyEdit`. */
  edit(fn: (c: CartoonContent) => CartoonContent, run?: EditRun): void;
  /** Takes away the step of `run`, such as when a pinch cancels a drag. */
  revert(run: EditRun): void;
  /** Takes away what `run` made, see `dropRun`. */
  drop(run: EditRun | undefined, clean: Clean): void;
  /** The content that `drop` would leave, for when the editor closes. */
  contentWithout(run: EditRun | undefined, clean: Clean): CartoonContent;
  /** Goes back one step. `drop` is a run that redo shouldn't bring back. */
  undo(drop?: EditRun): void;
  redo(): void;
  canUndo: boolean;
  canRedo: boolean;
  saveState: SaveState;
  /** After a conflict, saves the content of the editor over the saved one. */
  keepMine(): void;
  /** After a conflict, drops the edits and loads the saved content. */
  loadSaved(): void;
  /** After a lost login, saves again, such as after a login in another tab. */
  retry(): void;
  /** Sets the content to save as the editor closes, after its last render. */
  finish(content: CartoonContent): void;
}

/** Edits the content of `start`. See `SaverStart` for the rest of it. */
export function useCartoonContent(
  cartoonId: string,
  start: SaverStart,
): CartoonContentState {
  const queryClient = useQueryClient();
  const [history, setHistory] = useState<History<CartoonContent>>(() =>
    newHistory(start.content),
  );
  const [saveState, setSaveState] = useState(() => startState(start));
  const [saver] = useState((): Saver =>
    createSaver(
      {
        send: (body, keepalive) => saveContent(cartoonId, body, keepalive),
        load: () => fetchContent(cartoonId),
        keep: (saved) => keepContent(cartoonId, saved),
        clearKept: (by) => clearKeptContent(cartoonId, by),
        onState: setSaveState,
        onSaved: (saved) =>
          queryClient.setQueryData(contentQuery(cartoonId).queryKey, saved),
        reload: () => location.reload(),
      },
      start,
    ),
  );

  useEffect(() => saver.update(history.present), [saver, history.present]);

  useEffect(() => {
    saver.open();
    const hide = () => saver.hide();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') hide();
      else
        void saver.refresh().then((newer) => {
          if (newer) setHistory(newHistory(newer));
        });
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', hide);
    // A new version of the app loads only when no edit is lost by it.
    const removeSaver = saveBeforeReload(() => saver.prepareReload());
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', hide);
      removeSaver();
      saver.close();
    };
  }, [saver]);

  const edit = useCallback(
    (fn: (c: CartoonContent) => CartoonContent, run?: EditRun) =>
      setHistory((h) => applyEdit(h, fn, run, HISTORY_LIMIT)),
    [],
  );
  const revert = useCallback(
    (run: EditRun) => setHistory((h) => revertRun(h, run)),
    [],
  );
  const drop = useCallback(
    (run: EditRun | undefined, clean: Clean) =>
      setHistory((h) => dropRun(h, run, clean, HISTORY_LIMIT)),
    [],
  );
  const undo = useCallback(
    (drop?: EditRun) => setHistory((h) => undoStep(h, drop)),
    [],
  );
  const redo = useCallback(() => setHistory(redoStep), []);
  const finish = useCallback((c: CartoonContent) => saver.update(c), [saver]);

  return {
    content: history.present,
    edit,
    revert,
    drop,
    contentWithout: (run, clean) =>
      dropRun(history, run, clean, HISTORY_LIMIT).present,
    undo,
    redo,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    saveState,
    keepMine: () => void saver.keepMine(),
    loadSaved: () => saver.loadSaved(),
    retry: () => void saver.retry(),
    finish,
  };
}
