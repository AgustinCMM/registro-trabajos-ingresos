import { useMemo, useState } from 'react';
import { deleteWorkdayService } from '../services/workday.service';
import type { WorkdayItem } from '../types/rendimium.types';
import { ConfirmationModal } from './ConfirmationModal';
import { WorkdayFormModal } from './WorkdayFormModal';
import { UiIcon } from './UiIcon';
import { formatMinutesAsHoursAndMinutes } from '../utils/time.util';

interface WorkdaysSectionProps {
  workdays: WorkdayItem[];
  jobId: string;
  onAdd: () => void;
  onUpdated: () => Promise<void>;
}

type WorkdayFilter = 'ALL' | 'COMPLETE' | 'INCOMPLETE';
type SortOrder = 'desc' | 'asc';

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

function formatDateWithWeekday(value: string | null): string {
  if (!value) return 'Sin fecha';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Sin fecha';
  const weekday = date.toLocaleDateString('es-ES', { weekday: 'long' });
  const capitalizedWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return `${capitalizedWeekday}, ${date.toLocaleDateString('es-ES')}`;
}

function getWorkdayTimestamp(workday: WorkdayItem): number {
  const candidate = workday.workDate ?? workday.startTime ?? workday.createdAt;
  const ts = new Date(candidate).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

function isWorkdayIncompleteRecord(workday: WorkdayItem): boolean {
  return workday.isIncomplete || workday.minutes === null || workday.minutes <= 0;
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
  const [filter, setFilter] = useState<WorkdayFilter>('ALL');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const visibleWorkdays = useMemo(() => {
    const filtered = workdays.filter((workday) => {
      const incomplete = isWorkdayIncompleteRecord(workday);
      if (filter === 'COMPLETE') return !incomplete;
      if (filter === 'INCOMPLETE') return incomplete;
      return true;
    });

    return [...filtered].sort((a, b) => {
      const diff = getWorkdayTimestamp(a) - getWorkdayTimestamp(b);
      return sortOrder === 'desc' ? -diff : diff;
    });
  }, [workdays, filter, sortOrder]);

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
      <div className="records-toolbar">
        <div className="records-filter-tabs" role="tablist" aria-label="Filtrar jornadas">
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'ALL'}
            className={`records-filter-tab${filter === 'ALL' ? ' is-active' : ''}`}
            onClick={() => setFilter('ALL')}
          >
            Todas
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'COMPLETE'}
            className={`records-filter-tab${filter === 'COMPLETE' ? ' is-active' : ''}`}
            onClick={() => setFilter('COMPLETE')}
          >
            Completas
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'INCOMPLETE'}
            className={`records-filter-tab${filter === 'INCOMPLETE' ? ' is-active' : ''}`}
            onClick={() => setFilter('INCOMPLETE')}
          >
            Incompletas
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
      {workdays.length === 0 ? (
        <p className="section-caption">Sin jornadas registradas todavía.</p>
      ) : visibleWorkdays.length === 0 ? (
        <p className="section-caption">No hay jornadas que coincidan con el filtro seleccionado.</p>
      ) : (
        <ul className="record-list">
          {visibleWorkdays.map((workday) => {
            const incomplete = isWorkdayIncompleteRecord(workday);
            return (
              <li className="record-list-item workday-record" key={workday.id}>
                <div className="record-main">
                  <div className="record-primary-line">
                    <strong>{formatDateWithWeekday(workday.workDate ?? workday.startTime)}</strong>
                    <div className="workday-badges">
                      {!incomplete && workday.minutes !== null && workday.minutes > 0 && (
                        <span className="hours-pill">{formatMinutesAsHoursAndMinutes(workday.minutes)}</span>
                      )}
                      <span className={`status-badge ${incomplete ? 'status-pending' : 'status-complete'}`}>
                        {incomplete ? 'Incompleta' : 'Completa'}
                      </span>
                    </div>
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
            );
          })}
        </ul>
      )}
      {/* <p className="section-caption records-footnote">Las jornadas sin horario completo no suman horas.</p> */}

      <WorkdayFormModal isOpen={Boolean(editing)} jobId={jobId} workday={editing ?? undefined} onClose={() => setEditing(null)} onSaved={onUpdated} />
      <ConfirmationModal isOpen={Boolean(deleteTarget)} title="Eliminar jornada" message={deleteTarget ? `¿Querés eliminar la jornada del ${formatDate(deleteTarget.workDate)}? Esta acción no se puede deshacer.` : ''} isBusy={deleting} onCancel={() => setDeleteTarget(null)} onConfirm={() => void handleDelete()} />
    </section>
  );
}
