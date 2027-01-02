// The collapsed categories of the asset lists. Every list in the editor shares
// them. This is a state of the editor, so it is not in the cartoon or in the
// undo history.
import { createContext, useContext } from 'react';

import type { CategoryId } from '../library/categories.ts';

interface CollapsedCategories {
  collapsed: ReadonlySet<string>;
  /** Collapses the category, or opens it if `on` is false. */
  onCollapse(category: CategoryId, on: boolean): void;
}

export const CollapsedCategoriesContext =
  createContext<CollapsedCategories | null>(null);

export function useCollapsedCategories(): CollapsedCategories {
  const value = useContext(CollapsedCategoriesContext);
  if (!value) throw new Error('The asset lists need an Editor around them');
  return value;
}
