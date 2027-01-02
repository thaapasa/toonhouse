// The dialogs of the cast: the one that confirms the removal of a cast member,
// and the one that makes a cast member from an actor without one.
import { CONTENT_LIMITS } from '@toonhouse/api';
import { useState } from 'react';

import { Dialog } from '../components/Dialog.tsx';
import { useI18n } from '../i18n/index.tsx';

/** Asks to confirm the removal of a cast member that actors use. */
export function RemoveMemberDialog(props: {
  name: string;
  /** How many actors use it. */
  users: number;
  onRemove(): void;
  onClose(): void;
}) {
  const { tr } = useI18n();
  return (
    <Dialog
      title={tr('cast.removeTitle', { name: props.name })}
      onClose={props.onClose}
    >
      <p className="muted">{tr('cast.removeInfo', { n: props.users })}</p>
      <div className="row end">
        <button type="button" className="button" onClick={props.onClose}>
          {tr('cancel')}
        </button>
        <button
          type="button"
          className="button danger"
          onClick={props.onRemove}
        >
          {tr('cast.removeConfirm')}
        </button>
      </div>
    </Dialog>
  );
}

/** Asks the name of a new cast member made from an actor. */
export function FromActorDialog(props: {
  /** The name to start from, such as the name of the character. */
  initialName: string;
  onCreate(name: string): void;
  onClose(): void;
}) {
  const { tr } = useI18n();
  const [name, setName] = useState(props.initialName);
  return (
    <Dialog title={tr('cast.fromActorTitle')} onClose={props.onClose}>
      <form
        className="card-form"
        onSubmit={(e) => {
          e.preventDefault();
          props.onCreate(name);
        }}
      >
        <p className="muted">{tr('cast.fromActorInfo')}</p>
        <label className="field">
          <span>{tr('cast.name')}</span>
          <input
            value={name}
            maxLength={CONTENT_LIMITS.castName}
            // The dialog opens to type the name.
            autoFocus
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="row end">
          <button type="button" className="button" onClick={props.onClose}>
            {tr('cancel')}
          </button>
          <button type="submit" className="button primary">
            {tr('cast.create')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
