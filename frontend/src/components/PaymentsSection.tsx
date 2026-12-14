import { useState } from 'react';
import {
  deletePaymentService,
  updatePaymentService,
} from '../services/payment.service';
import type { PaymentItem } from '../types/rendimium.types';

interface PaymentsSectionProps {
  payments: PaymentItem[];
  onUpdated: () => Promise<void>;
}

export function PaymentsSection({
  payments,
  onUpdated,
}: PaymentsSectionProps) {
  const [error, setError] = useState<string | null>(null);

  async function handleMarkPaid(paymentId: string) {
    try {
      setError(null);
      await updatePaymentService(paymentId, { status: 'PAID' });
      await onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al marcar el cobro');
    }
  }

  async function handleDelete(paymentId: string) {
    try {
      setError(null);
      await deletePaymentService(paymentId);
      await onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar el cobro');
    }
  }

  return (
    <section className="surface-card section-card">
      <div className="section-heading">
        <div>
          <h3 className="section-title">Cobros</h3>
          <p className="section-caption">
            {payments.length} {payments.length === 1 ? 'cobro registrado' : 'cobros registrados'}
          </p>
        </div>
      </div>

      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}

      {payments.length === 0 ? (
        <p className="section-caption">Sin cobros registrados todavía.</p>
      ) : (
        <div className="table-responsive">
          <table className="jobs-table">
            <thead>
              <tr>
                <th>Concepto</th>
                <th>Fecha</th>
                <th>Estado</th>
                <th>Importe</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td>{payment.notes || 'Cobro sin concepto'}</td>
                  <td>
                    {payment.paidAt || payment.dueDate
                      ? new Date(payment.paidAt ?? payment.dueDate ?? '').toLocaleDateString('es-ES')
                      : '—'}
                  </td>
                  <td>
                    <span
                      className={`status-badge ${
                        payment.status === 'PAID'
                          ? 'status-complete'
                          : 'status-pending'
                      }`}
                    >
                      {payment.status === 'PAID'
                        ? 'Recibido'
                        : payment.status === 'PENDING'
                        ? 'Pendiente'
                        : 'Anulado'}
                    </span>
                  </td>
                  <td>
                    {payment.amount !== null && payment.amount !== ''
                      ? `${Number(payment.amount)
                          .toFixed(2)
                          .replace('.', ',')} €`
                      : '—'}
                  </td>
                  <td>
                    <div className="row-actions">
                      {payment.status !== 'PAID' && (
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => void handleMarkPaid(payment.id)}
                        >
                          Marcar recibido
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => void handleDelete(payment.id)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
