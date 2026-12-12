import React, { useId, useLayoutEffect, useRef } from 'react';
import { Icon } from './Icon';
import './Dialog.css';

interface DialogProps {
  title: string;
  onClose: () => void;
  /** Keeps the dialog open while a request is in flight. */
  busy?: boolean;
  children: React.ReactNode;
}

/** Modal on the native dialog element, which handles focus, Escape and the inert background. */
export const Dialog: React.FC<DialogProps> = ({ title, onClose, busy = false, children }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // A layout effect closes the dialog while it is still in the page, so focus returns to what opened it.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => dialog.close();
  }, []);

  const requestClose = () => {
    if (!busy) onClose();
  };

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      closedby={busy ? 'none' : 'closerequest'}
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div className="dialog-body">
        <div className="dialog-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="btn-icon" aria-label="Close" onClick={requestClose} disabled={busy}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
};
