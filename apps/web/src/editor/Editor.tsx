// The editor of a cartoon. It owns what the areas of the editor share: the
// content of the cartoon with its undo history and its saver, the collapsed
// categories of the asset lists, and the message about a save that failed. The address tells which area is open.
import { useMatch } from '@tanstack/react-router';
import type { Cartoon, SavedContent } from '@toonhouse/api';
import type { CartoonContent } from '@toonhouse/model';
import { Activity, useMemo, useState } from 'react';

import { CastArea } from './CastArea.tsx';
import { withCollapsed } from './collapse.ts';
import { CollapsedCategoriesContext } from './collapsedCategories.ts';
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
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const categories = useMemo(
    () => ({
      collapsed,
      onCollapse: (category: string, on: boolean) =>
        setCollapsed((c) => withCollapsed(c, [category], on)),
    }),
    [collapsed],
  );
  const inCast =
    useMatch({
      from: '/cartoons/$cartoonId/edit/cast',
      shouldThrow: false,
    }) !== undefined;
  const memberId = useMatch({
    from: '/cartoons/$cartoonId/edit/cast/$memberId',
    shouldThrow: false,
    select: (m) => m.params.memberId,
  });
  return (
    <CollapsedCategoriesContext value={categories}>
      {/* Hidden, not removed, so that the scene keeps its playhead, selection
          and zoom while another area is open. */}
      <Activity mode={inCast ? 'hidden' : 'visible'}>
        <SceneArea cartoon={cartoon} doc={doc} />
      </Activity>
      {inCast && <CastArea cartoon={cartoon} doc={doc} memberId={memberId} />}
      <SaveProblem
        state={doc.saveState}
        onKeepMine={doc.keepMine}
        onLoadSaved={doc.loadSaved}
        onRetry={doc.retry}
      />
    </CollapsedCategoriesContext>
  );
}
