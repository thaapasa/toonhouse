// The header of the editor. Each area of the editor renders it, because undo,
// the "Watch" button and the preview image depend on the state of the area. The
// tabs in it switch the area.
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { Cartoon } from '@toonhouse/api';
import type { CartoonContent } from '@toonhouse/model';
import type { CastScene } from '@toonhouse/renderer';

import { contentQuery } from '../api.ts';
import { IconButton } from '../components/IconButton.tsx';
import {
  BackIcon,
  PlayIcon,
  RedoIcon,
  UndoIcon,
} from '../components/icons.tsx';
import { SharingButton } from '../components/SharingDialog.tsx';
import { useI18n } from '../i18n/index.tsx';
import type { BackgroundAsset } from '../library/index.ts';
import { CartoonTitle } from './CartoonTitle.tsx';
import { PreviewButton } from './PreviewButton.tsx';
import type { CartoonContentState } from './useCartoonContent.ts';

export function EditorHeader(props: {
  cartoon: Cartoon;
  doc: CartoonContentState;
  onUndo(): void;
  /** The content to show in the player, without an unfinished edit. */
  contentToLeave(): CartoonContent;
  /** The frame for the preview image, if the area shows one. */
  previewFrame:
    { scene: CastScene; bg: BackgroundAsset; t: number } | undefined;
}) {
  const { cartoon, doc } = props;
  const { tr } = useI18n();
  const queryClient = useQueryClient();
  return (
    <header className="editor-header">
      <div className="header-side">
        <Link
          to="/"
          className="icon-button"
          aria-label={tr('editor.home')}
          title={tr('editor.home')}
        >
          <BackIcon />
        </Link>
        <CartoonTitle cartoon={cartoon} saveState={doc.saveState} />
      </div>
      <nav className="area-tabs" aria-label={tr('editor.areas')}>
        <Link
          to="/cartoons/$cartoonId/edit"
          params={{ cartoonId: cartoon.id }}
          activeOptions={{ exact: true }}
        >
          {tr('editor.areaScene')}
        </Link>
        <Link
          to="/cartoons/$cartoonId/edit/cast"
          params={{ cartoonId: cartoon.id }}
        >
          {tr('editor.areaCast')}
        </Link>
      </nav>
      <div className="header-side end">
        <PreviewButton cartoonId={cartoon.id} frame={props.previewFrame} />
        <SharingButton cartoon={cartoon} />
        <IconButton
          label="editor.undo"
          onClick={doc.canUndo ? props.onUndo : undefined}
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
              (old) => old && { ...old, content: props.contentToLeave() },
            )
          }
        >
          <PlayIcon size={16} />
          {tr('editor.watch')}
        </Link>
      </div>
    </header>
  );
}
