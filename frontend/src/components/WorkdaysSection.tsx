import { useState } from 'react';
import { deleteWorkdayService } from '../services/workday.service';
import type { WorkdayItem } from '../types/rendimium.types';
import { ConfirmationModal } from './ConfirmationModal';
import { WorkdayFormModal } from './WorkdayFormModal';
import { formatMinutesAsHoursAndMinutes } from '../utils/time.util';

interface WorkdaysSectionProps {
  workdays: WorkdayItem[];
  jobId: string;
  onAdd: () => void;
  onUpdated: () => Promise<void>;
}

function formatTime(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

function formatDate(value: string | null): string {
  if (!value) return 'Sin fecha';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Sin fecha' : date.toLocaleDateString('es-ES');
}

function isNextDay(start: string | null, end: string | null): boolean {
  if (!start || !end) return false;
  const startDate = new Date(start);
  const endDate = new Date(end);
  return !Number.isNaN(startDate.getTime()) && !Number.isNaN(endDate.getTime()) && endDate.toDateString() !== startDate.toDateString();
}

export function WorkdaysSection({ workdays, jobId, onAdd, onUpdated }: WorkdaysSectionProps) {
  const [editing, setEditing] = useState<WorkdayItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WorkdayItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      setError(null);
      await deleteWorkdayService(deleteTarget.id);
      setDeleteTarget(null);
      await onUpdated();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'No se pudo eliminar la jornada.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="surface-card section-card detail-records-section">
      <header className="records-heading">
        <div>
          <h3 className="section-title">Jornadas</h3>
          <p className="section-caption">{workdays.length} {workdays.length === 1 ? 'jornada' : 'jornadas'}</p>
        </div>
        <button type="button" className="button button-secondary" onClick={onAdd}>＋ Añadir jornada</button>
      </header>
      {error && <p className="error-text" role="alert">{error}</p>}
      {workdays.length === 0 ? <p className="section-caption">Sin jornadas registradas todavía.</p> : (
        <ul className="record-list">
          {workdays.map((workday) => (
            <li className="record-list-item workday-record" key={workday.id}>
              <div className="record-main">
                <div className="record-primary-line">
                  <strong>{formatDate(workday.workDate ?? workday.startTime)}</strong>
                  {workday.minutes !== null && workday.minutes > 0 && <span className="hours-pill">{formatMinutesAsHoursAndMinutes(workday.minutes)}</span>}
                </div>
                <p className="record-secondary-line">
                  {workday.startTime || workday.endTime
                    ? `${formatTime(workday.startTime)} – ${formatTime(workday.endTime)}${isNextDay(workday.startTime, workday.endTime) ? ' (+1 día)' : ''}`
                    : 'Sin horario'}
                  <span>Descanso: {workday.breakMinutes} min</span>
                </p>
                {workday.description && <p className="record-description">{workday.description}</p>}
              </div>
              <div className="record-actions record-actions-column">
                <button type="button" className="text-action" onClick={() => setEditing(workday)}>Editar</button>
                <button type="button" className="text-action text-action-danger" onClick={() => setDeleteTarget(workday)}>Eliminar</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {/* <p className="section-caption records-footnote">Las jornadas sin horario completo no suman horas.</p> */}

      <WorkdayFormModal isOpen={Boolean(editing)} jobId={jobId} workday={editing ?? undefined} onClose={() => setEditing(null)} onSaved={onUpdated} />
      <ConfirmationModal isOpen={Boolean(deleteTarget)} title="Eliminar jornada" message={deleteTarget ? `¿Querés eliminar la jornada del ${formatDate(deleteTarget.workDate)}? Esta acción no se puede deshacer.` : ''} isBusy={deleting} onCancel={() => setDeleteTarget(null)} onConfirm={() => void handleDelete()} />
    </section>
  );
}
