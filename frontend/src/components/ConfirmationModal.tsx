import { useId } from 'react';

interface ConfirmationModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  isBusy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmationModal({
  isOpen,
  title,
  message,
  confirmLabel = 'Eliminar',
  isBusy = false,
  onCancel,
  onConfirm,
}: ConfirmationModalProps) {
  const modalId = useId();
  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isBusy) onCancel();
      }}
    >
      <section className="quick-add-modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby={`${modalId}-title`} aria-describedby={`${modalId}-message`}>
        <header className="quick-add-header">
          <h2 className="section-title" id={`${modalId}-title`}>{title}</h2>
          <button type="button" className="modal-close-button" onClick={onCancel} disabled={isBusy} aria-label="Cerrar ventana">×</button>
        </header>
        <p id={`${modalId}-message`} className="confirm-modal-message">{message}</p>
        <footer className="quick-add-actions">
          <button type="button" className="button button-secondary" onClick={onCancel} disabled={isBusy}>Cancelar</button>
          <button type="button" className="button button-danger" onClick={onConfirm} disabled={isBusy}>
            {isBusy ? 'Eliminando…' : confirmLabel}
          </button>
        </footer>
      </section>
    </div>
  );
}
