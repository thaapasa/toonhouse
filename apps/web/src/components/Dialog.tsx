import { type ReactNode, useEffect, useRef } from 'react';

/**
 * A modal dialog. It uses the `dialog` element, which keeps the focus inside.
 * Escape and a tap on the backdrop close it, unless `dismissable` is false.
 * Then only the dialog's own buttons close it.
 */
export function Dialog(props: {
  title: string;
  onClose: () => void;
  dismissable?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { onClose, dismissable = true } = props;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (dismissable) onClose();
      }}
      // Chrome closes the dialog anyway when the user presses Escape twice, so
      // a dialog that must stay open opens again.
      onClose={(e) => {
        const dialog = e.currentTarget;
        if (!dismissable && dialog.isConnected) dialog.showModal();
      }}
      // The body fills the dialog, so only a tap on the backdrop lands on the
      // dialog element itself.
      onClick={(e) => {
        if (dismissable && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog-body">
        <h2 id="dialog-title">{props.title}</h2>
        {props.children}
      </div>
    </dialog>
  );
}
