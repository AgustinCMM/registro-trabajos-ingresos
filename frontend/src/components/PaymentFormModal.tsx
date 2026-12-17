import type React from 'react';
import { useState } from 'react';
import { createPaymentService, updatePaymentService } from '../services/payment.service';
import type { ParsedPaymentFields } from '../services/ai.service';
import type { CreatePaymentPayload, PaymentItem, PaymentMethod, PaymentStatus, UpdatePaymentPayload } from '../types/rendimium.types';
import { AiFormAssistBox } from './AiFormAssistBox';

interface PaymentFormModalProps {
  isOpen: boolean;
  jobId: string;
  payment?: PaymentItem | undefined;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

function dateInputValue(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function localDateToIso(value: string): string {
  return new Date(`${value}T12:00:00`).toISOString();
}

function PaymentFormModalContent({
  jobId,
  payment,
  onClose,
  onSaved,
}: Omit<PaymentFormModalProps, 'isOpen'>) {
  const [amount, setAmount] = useState(
    payment?.amount == null ? '' : String(payment.amount)
  );
  const [status, setStatus] = useState<PaymentStatus>(
    payment?.status === 'PAID' || payment?.status === 'PENDING' ? payment.status : 'PAID'
  );
  const [method, setMethod] = useState<PaymentMethod | ''>(payment?.method ?? '');
  const [date, setDate] = useState(
    dateInputValue(payment?.paidAt ?? payment?.dueDate ?? null)
  );
  const [notes, setNotes] = useState(payment?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Aplica los campos detectados por el asistente sin sobrescribir campos ausentes
  function handleApplyAiFields(fields: ParsedPaymentFields) {
    if (fields.amount !== null && fields.amount !== undefined) {
      setAmount(String(fields.amount));
    }
    if (fields.status && fields.status !== 'CANCELLED') setStatus(fields.status);
    if (fields.method) setMethod(fields.method);
    if (fields.date) setDate(fields.date);
    if (fields.notes) setNotes(fields.notes);
  }

  async function handleSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedAmount = amount.trim() === '' ? null : Number(amount);
    if (parsedAmount !== null && (!Number.isFinite(parsedAmount) || parsedAmount < 0)) {
      setError('El importe debe ser válido y mayor o igual a 0.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const isoDate = date ? localDateToIso(date) : null;
      if (payment) {
        const keepsPaidDate = status === 'CANCELLED' && Boolean(payment.paidAt);
        const keepsDueDate = status === 'CANCELLED' && Boolean(payment.dueDate);
        const payload: UpdatePaymentPayload = {
          amount: parsedAmount,
          status,
          method: method || null,
          paidAt: status === 'PAID' || keepsPaidDate ? isoDate : null,
          dueDate: status === 'PENDING' || keepsDueDate ? isoDate : null,
          notes: notes.trim() || null,
        };
        await updatePaymentService(payment.id, payload);
      } else {
        const payload: CreatePaymentPayload = { jobId, amount: parsedAmount, status };
        if (method) payload.method = method;
        if (status === 'PAID' && isoDate) payload.paidAt = isoDate;
        if (status === 'PENDING' && isoDate) payload.dueDate = isoDate;
        if (notes.trim()) payload.notes = notes.trim();
        await createPaymentService(payload);
      }
      await onSaved();
      onClose();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'No se pudo guardar el cobro.');
    } finally {
      setSaving(false);
    }
  }

  const dateLabel = status === 'PENDING' ? 'Fecha prevista (opcional)' : status === 'PAID' ? 'Fecha del cobro (opcional)' : 'Fecha (opcional)';

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose();
    }}>
      <section className="quick-add-modal" role="dialog" aria-modal="true" aria-labelledby="payment-form-title">
        <header className="quick-add-header">
          <h2 className="section-title" id="payment-form-title">{payment ? 'Editar cobro' : 'Añadir cobro'}</h2>
          <button type="button" className="modal-close-button" onClick={onClose} disabled={saving} aria-label="Cerrar ventana">×</button>
        </header>
        <form className="quick-add-form" onSubmit={handleSubmit}>
          <AiFormAssistBox<ParsedPaymentFields>
            target="payment"
            placeholder="Ej. Cobro pendiente de 450 € por transferencia, anticipo"
            disabled={saving}
            onApplyFields={handleApplyAiFields}
          />
          <div className="quick-add-field-grid">
            <label className="form-field">
              <span>Importe (€)</span>
              <input className="form-input" type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Opcional" />
            </label>
            <label className="form-field">
              <span>Estado</span>
              <select className="form-input" value={status} onChange={(event) => setStatus(event.target.value as PaymentStatus)}>
                <option value="PENDING">Pendiente</option>
                <option value="PAID">Recibido</option>
              </select>
            </label>
          </div>
          <label className="form-field">
            <span>Forma de pago (opcional)</span>
            <select className="form-input" value={method} onChange={(event) => setMethod(event.target.value as PaymentMethod | '')}>
              <option value="">Sin especificar</option>
              <option value="CASH">Efectivo</option>
              <option value="TRANSFER">Transferencia</option>
            </select>
          </label>
          <label className="form-field">
            <span>{dateLabel}</span>
            <input className="form-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
          <label className="form-field">
            <span>Concepto o notas (opcional)</span>
            <textarea className="form-input" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </label>
          {error && <p className="feedback feedback-error" role="alert">{error}</p>}
          <footer className="quick-add-actions">
            <button type="button" className="button button-secondary" onClick={onClose} disabled={saving}>Cancelar</button>
            <button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Guardando…' : payment ? 'Guardar cambios' : 'Guardar cobro'}</button>
          </footer>
        </form>
      </section>
    </div>
  );
}

// Modal para crear o editar un cobro con autocompletado por IA
export function PaymentFormModal({ isOpen, jobId, payment, onClose, onSaved }: PaymentFormModalProps) {
  if (!isOpen) return null;
  return (
    <PaymentFormModalContent
      key={payment?.id ?? 'new-payment'}
      jobId={jobId}
      payment={payment}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}