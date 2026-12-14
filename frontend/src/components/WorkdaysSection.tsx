import { useState } from 'react';
import {
  deleteWorkdayService,
  updateWorkdayService,
} from '../services/workday.service';
import type { WorkdayItem } from '../types/rendimium.types';

interface WorkdaysSectionProps {
  workdays: WorkdayItem[];
  onUpdated: () => Promise<void>;
}

function crossesMidnight(startIso: string | null, endIso: string | null): boolean {
  if (!startIso || !endIso) return false;
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return false;
  return end.toDateString() !== start.toDateString() || end.getTime() <= start.getTime();
}

function formatTimeRange(workday: WorkdayItem): string {
  if (!workday.startTime && !workday.endTime) return 'Sin horario';
  const fmt = (iso: string | null) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  };
  const suffix = crossesMidnight(workday.startTime, workday.endTime) ? ' (+1 día)' : '';
  return `${fmt(workday.startTime)} - ${fmt(workday.endTime)}${suffix}`;
}

export function WorkdaysSection({
  workdays,
  onUpdated,
}: WorkdaysSectionProps) {
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editEndTime, setEditEndTime] = useState('');

  function startEditEnd(workday: WorkdayItem) {
    setEditingId(workday.id);
    setEditEndTime(workday.endTime ? workday.endTime.slice(0, 16) : '');
  }

  async function handleSaveEnd(workdayId: string) {
    if (!editEndTime) return;
    try {
      setError(null);
      await updateWorkdayService(workdayId, {
        endTime: new Date(editEndTime).toISOString(),
      });
      setEditingId(null);
      setEditEndTime('');
      await onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar la salida');
    }
  }

  async function handleDelete(workdayId: string) {
    try {
      setError(null);
      await deleteWorkdayService(workdayId);
      await onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar la jornada');
    }
  }

  return (
    <section className="surface-card section-card">
      <div className="section-heading">
        <div>
          <h3 className="section-title">Jornadas</h3>
          <p className="section-caption">
            {workdays.length} {workdays.length === 1 ? 'jornada' : 'jornadas'}
          </p>
        </div>
      </div>

      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}

      {workdays.length === 0 ? (
        <p className="section-caption">Sin jornadas registradas todavía.</p>
      ) : (
        <div className="table-responsive">
          <table className="jobs-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Horario</th>
                <th>Descanso</th>
                <th>Horas</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {workdays.map((workday) => (
                <tr key={workday.id}>
                  <td>
                    {workday.workDate
                      ? new Date(workday.workDate).toLocaleDateString('es-ES')
                      : 'Sin fecha'}
                  </td>
                  <td>{formatTimeRange(workday)}</td>
                  <td>{workday.breakMinutes} min</td>
                  <td>
                    {workday.minutes !== null && workday.minutes > 0
                      ? `${Number((workday.minutes / 60).toFixed(2))
                          .toString()
                          .replace('.', ',')} h`
                      : '—'}
                  </td>
                  <td>
                    {editingId === workday.id ? (
                      <div className="row-actions">
                        <input
                          type="datetime-local"
                          className="input-control"
                          value={editEndTime}
                          onChange={(e) => setEditEndTime(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => void handleSaveEnd(workday.id)}
                        >
                          Guardar
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => setEditingId(null)}
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => startEditEnd(workday)}
                        >
                          {workday.endTime ? 'Editar salida' : 'Completar salida'}
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => void handleDelete(workday.id)}
                        >
                          Eliminar
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="section-caption">
        Las jornadas sin horario cerrado no suman horas hasta completarse.
      </p>
    </section>
  );
}
