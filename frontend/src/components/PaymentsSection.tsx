import { useMemo, useState } from 'react';
import { deletePaymentService } from '../services/payment.service';
import type { PaymentItem } from '../types/rendimium.types';
import { ConfirmationModal } from './ConfirmationModal';
import { PaymentFormModal } from './PaymentFormModal';
import { UiIcon } from './UiIcon';

interface PaymentsSectionProps {
  payments: PaymentItem[];
  jobId: string;
  onAdd: () => void;
  onUpdated: () => Promise<void>;
}

type PaymentFilter = 'ALL' | 'PAID' | 'PENDING';
type SortOrder = 'desc' | 'asc';

function formatCurrency(value: number | string | null): string {
  if (value === null || value === '') return '—';
  return `${Number(value).toFixed(2).replace('.', ',')} €`;
}

function formatDate(value: string | null): string {
  if (!value) return 'Sin fecha';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Sin fecha' : date.toLocaleDateString('es-ES');
}

function formatPaymentMethod(method: PaymentItem['method']): string | null {
  if (method === 'CASH') return 'Efectivo';
  if (method === 'TRANSFER') return 'Transferencia';
  return null;
}

function getPaymentTimestamp(payment: PaymentItem): number {
  const candidate = payment.paidAt ?? payment.dueDate ?? payment.createdAt;
  const ts = new Date(candidate).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

export function PaymentsSection({ payments, jobId, onAdd, onUpdated }: PaymentsSectionProps) {
  const [editing, setEditing] = useState<PaymentItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PaymentItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<PaymentFilter>('ALL');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const visiblePayments = useMemo(() => {
    const filtered = payments.filter((payment) => {
      if (filter === 'PAID') return payment.status === 'PAID';
      if (filter === 'PENDING') return payment.status === 'PENDING';
      return true;
    });

    return [...filtered].sort((a, b) => {
      const diff = getPaymentTimestamp(a) - getPaymentTimestamp(b);
      return sortOrder === 'desc' ? -diff : diff;
    });
  }, [payments, filter, sortOrder]);

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      setError(null);
      await deletePaymentService(deleteTarget.id);
      setDeleteTarget(null);
      await onUpdated();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'No se pudo eliminar el cobro.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="surface-card section-card detail-records-section">
      <header className="records-heading">
        <div>
          <h3 className="section-title">Cobros</h3>
          <p className="section-caption">{payments.length} {payments.length === 1 ? 'cobro registrado' : 'cobros registrados'}</p>
        </div>
        <button type="button" className="button button-secondary" onClick={onAdd}>＋ Añadir cobro</button>
      </header>
      <div className="records-toolbar">
        <div className="records-filter-tabs" role="tablist" aria-label="Filtrar cobros">
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'ALL'}
            className={`records-filter-tab${filter === 'ALL' ? ' is-active' : ''}`}
            onClick={() => setFilter('ALL')}
          >
            Todos
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'PAID'}
            className={`records-filter-tab${filter === 'PAID' ? ' is-active' : ''}`}
            onClick={() => setFilter('PAID')}
          >
            Recibidos
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'PENDING'}
            className={`records-filter-tab${filter === 'PENDING' ? ' is-active' : ''}`}
            onClick={() => setFilter('PENDING')}
          >
            Pendientes
          </button>
        </div>
        <button
          type="button"
          className="records-sort-button"
          onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
          aria-label={sortOrder === 'desc' ? 'Ordenado por fecha descendente, cambiar a ascendente' : 'Ordenado por fecha ascendente, cambiar a descendente'}
        >
          <span>Ordenar: <strong>Fecha</strong></span>
          <UiIcon name="arrowDown" className={`sort-direction-icon${sortOrder === 'asc' ? ' is-ascending' : ''}`} />
        </button>
      </div>
      {error && <p className="error-text" role="alert">{error}</p>}
      {payments.length === 0 ? (
        <p className="section-caption">Sin cobros registrados todavía.</p>
      ) : visiblePayments.length === 0 ? (
        <p className="section-caption">No hay cobros que coincidan con el filtro seleccionado.</p>
      ) : (
        <ul className="record-list">
          {visiblePayments.map((payment) => (
            <li className="record-list-item payment-record" key={payment.id}>
              <div className="record-main">
                <strong className="record-payment-amount">{formatCurrency(payment.amount)}</strong>
                <p className="record-secondary-line">
                  {formatDate(payment.paidAt ?? payment.dueDate)}
                  <span className={`status-badge ${payment.status === 'PAID' ? 'status-complete' : payment.status === 'PENDING' ? 'status-pending' : 'status-cancelled'}`}>
                    {payment.status === 'PAID' ? 'Recibido' : payment.status === 'PENDING' ? 'Pendiente' : 'Anulado'}
                  </span>
                  {formatPaymentMethod(payment.method) && <span className={`payment-method-badge payment-method-${payment.method?.toLowerCase()}`}>{formatPaymentMethod(payment.method)}</span>}
                </p>
                <p className="record-description">{payment.notes || 'Cobro sin concepto'}</p>
              </div>
              <div className="record-actions record-actions-column">
                <button type="button" className="text-action" onClick={() => setEditing(payment)}>Editar</button>
                <button type="button" className="text-action text-action-danger" onClick={() => setDeleteTarget(payment)}>Eliminar</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <PaymentFormModal isOpen={Boolean(editing)} jobId={jobId} payment={editing ?? undefined} onClose={() => setEditing(null)} onSaved={onUpdated} />
      <ConfirmationModal isOpen={Boolean(deleteTarget)} title="Eliminar cobro" message={deleteTarget ? `¿Querés eliminar «${deleteTarget.notes || 'Cobro sin concepto'}» por ${formatCurrency(deleteTarget.amount)}? Esta acción no se puede deshacer.` : ''} isBusy={deleting} onCancel={() => setDeleteTarget(null)} onConfirm={() => void handleDelete()} />
    </section>
  );
}
