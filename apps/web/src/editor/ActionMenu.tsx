// The button in the toolbar of an actor that shows what its body does, and the
// menu of all its actions that the button opens.
import type { ClipId } from '@toonhouse/model';
import {
  type ComponentType,
  type KeyboardEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import {
  ChevronDownIcon,
  ExpressionIcon,
  GiveIcon,
  LookIcon,
  PickUpIcon,
  PointIcon,
  PutDownIcon,
  TalkIcon,
  WaveIcon,
} from '../components/icons.tsx';
import { type TextKey, useI18n } from '../i18n/index.tsx';
import {
  itemKey,
  type MenuAction,
  type MenuGroup,
  type MenuItem,
} from './actionMenu.ts';
import { CLIP_ICONS, GESTURE_ICONS } from './clipIcons.tsx';
import { useNames } from './names.ts';

const HappyIcon = () => <ExpressionIcon kind="happy" />;

type Other = Exclude<MenuAction['type'], 'clip' | 'gesture'>;

const ICONS: Record<Other, ComponentType> = {
  point: PointIcon,
  wave: WaveIcon,
  pickUp: PickUpIcon,
  give: GiveIcon,
  putDown: PutDownIcon,
  talk: TalkIcon,
  expression: HappyIcon,
  look: LookIcon,
};

/** The texts of the actions that don't name a prop. */
const TITLES: Record<Other, TextKey> = {
  point: 'menu.point',
  wave: 'hands.wave',
  pickUp: 'menu.pickUp',
  give: 'menu.give',
  putDown: 'menu.putDown',
  talk: 'menu.talk',
  expression: 'menu.expression',
  look: 'face.lookAtCamera',
};

export interface ActionMenuProps {
  /** What the body of the actor does at the current time. */
  current: ClipId;
  groups: readonly MenuGroup[];
  /** The names of the actors, for the props. */
  names: ReadonlyMap<string, string>;
  open: boolean;
  onOpen(open: boolean): void;
  onPick(action: MenuAction): void;
}

export function ActionMenu(props: ActionMenuProps) {
  const { tr } = useI18n();
  const names = useNames();
  const button = useRef<HTMLButtonElement>(null);
  const Icon = CLIP_ICONS[props.current];
  return (
    <>
      <button
        ref={button}
        type="button"
        className="action-button"
        aria-haspopup="menu"
        aria-expanded={props.open}
        aria-label={tr('menu.open', { name: names.clip(props.current) })}
        title={tr('editor.actions')}
        onClick={() => props.onOpen(true)}
      >
        <Icon />
        <span>{names.clip(props.current)}</span>
        <ChevronDownIcon />
      </button>
      {props.open &&
        // The stage takes the wheel events inside it, so that the menu
        // wouldn't scroll there.
        createPortal(
          <Menu {...props} anchor={() => button.current} />,
          document.body,
        )}
    </>
  );
}

/** The room between the menu, the button and the edges of the window. */
const GAP = 8;

/**
 * Where the menu goes: below the button, or else beside its toolbar. If it
 * doesn't fit there either, it covers the toolbar.
 */
function placeMenu(menu: DOMRect, button: DOMRect, bar: DOMRect) {
  const right = window.innerWidth - GAP - menu.width;
  const bottom = window.innerHeight - GAP - menu.height;
  const within = (v: number, max: number) => Math.max(GAP, Math.min(v, max));
  const below = button.bottom + GAP;
  if (below <= bottom) return { left: within(button.left, right), top: below };
  const after = bar.right + GAP;
  const before = bar.left - GAP - menu.width;
  return {
    left:
      after <= right ? after : before >= GAP ? before : within(after, right),
    top: within(bar.top, bottom),
  };
}

function Menu(props: ActionMenuProps & { anchor(): HTMLElement | null }) {
  const { tr } = useI18n();
  const names = useNames();
  const ref = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState({ left: 0, top: 0 });
  const { anchor, onOpen, groups } = props;
  const items = groups.flatMap((g) => g.items);
  // The item that the Tab key goes to. It starts at what the body does.
  const [focused, setFocused] = useState(() =>
    Math.max(
      items.findIndex((i) => i.on),
      0,
    ),
  );

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const place = () => {
      const button = anchor();
      if (!button) return;
      const bar = button.closest('.action-bar') ?? button;
      setAt(
        placeMenu(
          dialog.getBoundingClientRect(),
          button.getBoundingClientRect(),
          bar.getBoundingClientRect(),
        ),
      );
    };
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
    place();
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('resize', place);
      dialog.close();
    };
    // Only when the menu opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const title = ({ action }: MenuItem) => {
    if (action.type === 'clip') return names.clip(action.clip);
    if (action.type === 'gesture') return tr(`menu.${action.gesture}`);
    if ('hold' in action && action.hold) {
      const name = props.names.get(action.hold.prop.id) ?? '';
      return tr(action.type === 'give' ? 'menu.giveProp' : 'hands.putDown', {
        name,
      });
    }
    return tr(TITLES[action.type]);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const buttons = [
      ...e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ];
    const to = nextItem(
      buttons.map((b) => b.getBoundingClientRect()),
      focused,
      e.key,
    );
    if (to === null) return;
    e.preventDefault();
    buttons[to]?.focus();
  };

  return (
    <dialog
      ref={ref}
      className="action-menu"
      aria-label={tr('editor.actions')}
      style={at}
      onCancel={(e) => {
        e.preventDefault();
        onOpen(false);
      }}
      // The content fills the dialog, so this is a tap outside the menu.
      onClick={(e) => {
        if (e.target === e.currentTarget) onOpen(false);
      }}
    >
      <div
        role="menu"
        aria-label={tr('editor.actions')}
        className="action-menu-body"
        onKeyDown={onKeyDown}
      >
        {groups.map((g) => (
          <div key={g.id} role="group" aria-labelledby={`menu-${g.id}`}>
            <h3 id={`menu-${g.id}`}>{tr(`menu.${g.id}`)}</h3>
            <div className="action-menu-grid">
              {g.items.map((item) => {
                const i = items.indexOf(item);
                const { action, on, needs } = item;
                const Icon =
                  action.type === 'clip'
                    ? CLIP_ICONS[action.clip]
                    : action.type === 'gesture'
                      ? GESTURE_ICONS[action.gesture]
                      : ICONS[action.type];
                return (
                  <button
                    key={itemKey(item)}
                    type="button"
                    role="menuitem"
                    className={
                      action.type === 'clip' ? 'menu-item' : 'menu-item beside'
                    }
                    tabIndex={i === focused ? 0 : -1}
                    aria-current={on || undefined}
                    // A disabled button can't have the focus, and then a screen
                    // reader wouldn't read what the action needs.
                    aria-disabled={needs !== undefined || undefined}
                    onFocus={() => setFocused(i)}
                    onClick={() => {
                      if (needs) return;
                      onOpen(false);
                      props.onPick(action);
                    }}
                  >
                    <Icon />
                    <span>
                      {title(item)}
                      {needs && <small>{tr(needs)}</small>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </dialog>
  );
}

/** The item that a key moves the focus to, or null for the other keys. */
function nextItem(
  boxes: readonly DOMRect[],
  i: number,
  key: string,
): number | null {
  const last = boxes.length - 1;
  switch (key) {
    case 'ArrowRight':
      return i === last ? 0 : i + 1;
    case 'ArrowLeft':
      return i === 0 ? last : i - 1;
    case 'Home':
      return 0;
    case 'End':
      return last;
    case 'ArrowDown':
    case 'ArrowUp': {
      // The nearest item of the next row, whatever the columns are.
      const from = boxes[i]!;
      const sign = key === 'ArrowDown' ? 1 : -1;
      const far = (b: DOMRect) => sign * (b.top - from.top);
      const beyond = boxes.filter((b) => far(b) > 1);
      if (beyond.length === 0) return i;
      const row = Math.min(...beyond.map(far));
      const aside = (b: DOMRect) => Math.abs(b.left - from.left);
      const to = beyond
        .filter((b) => far(b) < row + 1)
        .reduce((a, b) => (aside(b) < aside(a) ? b : a));
      return boxes.indexOf(to);
    }
    default:
      return null;
  }
}
