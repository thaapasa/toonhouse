// The editor of a cartoon. It owns what the areas of the editor share: the
// content of the cartoon with its undo history and its saver, and the message
// about a save that failed.
import type { Cartoon, SavedContent } from '@toonhouse/api';
import type { CartoonContent } from '@toonhouse/model';
import { useState } from 'react';

import { clearKeptContent, keptContent } from './keptContent.ts';
import { SaveProblem } from './SaveProblem.tsx';
import { type SaverStart, startFrom } from './saver.ts';
import { SceneArea } from './SceneArea.tsx';
import { newScene } from './sceneEdit.ts';
import { useCartoonContent } from './useCartoonContent.ts';

/** A cartoon without scenes gets its first scene when it opens. */
const withScene = (c: CartoonContent): CartoonContent =>
  c.scenes.length > 0 ? c : { ...c, scenes: [newScene()] };

export function Editor(props: { cartoon: Cartoon; initial: SavedContent }) {
  const { cartoon } = props;
  // The edits kept over a login go on from where they were.
  const [start] = useState((): SaverStart => {
    const { dropKept, ...start } = startFrom(
      props.initial,
      keptContent(cartoon.id),
    );
    if (dropKept) clearKeptContent(cartoon.id);
    return { ...start, content: withScene(start.content) };
  });
  const doc = useCartoonContent(cartoon.id, start);
  return (
    <>
      <SceneArea cartoon={cartoon} doc={doc} />
      <SaveProblem
        cartoonId={cartoon.id}
        state={doc.saveState}
        onKeepMine={doc.keepMine}
        onLoadSaved={doc.loadSaved}
        onRetry={doc.retry}
      />
    </>
  );
}
