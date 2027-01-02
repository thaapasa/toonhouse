// A list of library assets to pick from, in categories that the user can
// collapse. Above it are the buttons that turn the asset packs of the cartoon
// on and off.
import { type ReactNode } from 'react';

import { ChevronDownIcon, ChevronRightIcon } from '../components/icons.tsx';
import { useI18n } from '../i18n/index.tsx';
import { type AssetGroup, groupsToShow } from '../library/groups.ts';
import { PACKS } from '../library/index.ts';
import { useCollapsedCategories } from './collapsedCategories.ts';
import { useNames } from './names.ts';

/** The choice of asset packs, which every asset list of the cartoon shares. */
export interface PackChoice {
  /** The packs that are off. It can have packs that the library doesn't. */
  packsOff: readonly string[];
  onTogglePack(pack: string): void;
}

interface Props<T> extends PackChoice {
  groups: readonly AssetGroup<T>[];
  /** What to do with the list, shown under it. */
  hint: string;
  /** Two wide pictures on a row, for the backgrounds. */
  wide?: boolean;
  /** The button of one asset, with a key. */
  children(asset: T): ReactNode;
}

export function AssetList<T extends { id: string }>(props: Props<T>) {
  const { packsOff } = props;
  const { tr } = useI18n();
  const names = useNames();
  const { collapsed, onCollapse } = useCollapsedCategories();
  const groups = groupsToShow(props.groups, packsOff);
  return (
    <>
      <div
        className="pack-toggles"
        role="group"
        aria-label={tr('library.packs')}
      >
        {PACKS.map((pack) => (
          <button
            key={pack}
            type="button"
            aria-pressed={!packsOff.includes(pack)}
            onClick={() => props.onTogglePack(pack)}
          >
            {names.pack(pack)}
          </button>
        ))}
      </div>
      {groups.length > 0 ? (
        <>
          <div className="asset-groups">
            {groups.map(({ category, assets }) => {
              const open = !collapsed.has(category);
              return (
                <section key={category}>
                  <h3>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => onCollapse(category, open)}
                    >
                      {open ? <ChevronDownIcon /> : <ChevronRightIcon />}
                      {tr(`category.${category}`)}
                    </button>
                  </h3>
                  {open && (
                    <div
                      className={
                        props.wide ? 'library-grid wide' : 'library-grid'
                      }
                    >
                      {assets.map(props.children)}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
          <p className="muted small">{props.hint}</p>
        </>
      ) : (
        <p className="muted">{tr('library.empty')}</p>
      )}
    </>
  );
}
