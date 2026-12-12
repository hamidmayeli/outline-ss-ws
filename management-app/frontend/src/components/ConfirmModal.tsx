import React from 'react';
import { Dialog } from './Dialog';

interface ConfirmModalProps {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}) => (
  <Dialog title={title} onClose={onCancel}>
    <p>{message}</p>
    <div className="dialog-actions">
      <button type="button" className="btn" onClick={onCancel} data-autofocus>
        {cancelLabel}
      </button>
      <button type="button" className="btn btn-danger" onClick={onConfirm}>
        {confirmLabel}
      </button>
    </div>
  </Dialog>
);
