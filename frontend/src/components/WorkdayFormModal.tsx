import type React from 'react';
import { useMemo, useState } from 'react';
import { createWorkdayService, updateWorkdayService } from '../services/workday.service';
import type { ParsedWorkdayFields } from '../services/ai.service';
import type { CreateWorkdayPayload, UpdateWorkdayPayload, WorkdayItem } from '../types/rendimium.types';
import { formatMinutesAsHoursAndMinutes } from '../utils/time.util';
import { AiFormAssistBox } from './AiFormAssistBox';

interface WorkdayFormModalProps {
  isOpen: boolean;
  jobId: string;
  workday?: WorkdayItem | undefined;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

function dateInputValue(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function timeInputValue(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function localDateToIso(date: string, time = '12:00', nextDay = false): string {
  const result = new Date(`${date}T${time}:00`);
  if (nextDay) result.setDate(result.getDate() + 1);
  return result.toISOString();
}

function todayInputValue(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function WorkdayFormModalContent({
  jobId,
  workday,
  onClose,
  onSaved,
}: Omit<WorkdayFormModalProps, 'isOpen'>) {
  const [workDate, setWorkDate] = useState(dateInputValue(workday?.workDate ?? null));
  const [startTime, setStartTime] = useState(timeInputValue(workday?.startTime ?? null));
  const [endTime, setEndTime] = useState(timeInputValue(workday?.endTime ?? null));
  const [breakMinutes, setBreakMinutes] = useState(String(workday?.breakMinutes ?? 0));
  const [description, setDescription] = useState(workday?.description ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Aplica los campos extraídos del texto plano para actualizar también la vista previa de duración
  function handleApplyAiFields(fields: ParsedWorkdayFields) {
    if (fields.workDate) setWorkDate(fields.workDate);
    if (fields.startTime) setStartTime(fields.startTime);
    if (fields.endTime) setEndTime(fields.endTime);
    if (fields.breakMinutes !== null && fields.breakMinutes !== undefined) {
      setBreakMinutes(String(fields.breakMinutes));
    }
    if (fields.description) setDescription(fields.description);
  }

  const preview = useMemo(() => {
    if (!startTime || !endTime) return { minutes: null as number | null, crossesMidnight: false, error: null as string | null };
    const [startHour, startMinute] = startTime.split(':').map(Number);
    const [endHour, endMinute] = endTime.split(':').map(Number);
    const start = startHour * 60 + startMinute;
    let end = endHour * 60 + endMinute;
    const crossesMidnight = end <= start;
    if (crossesMidnight) end += 1440;
    const rest = breakMinutes.trim() === '' ? 0 : Number(breakMinutes);
    if (!Number.isInteger(rest) || rest < 0) return { minutes: null, crossesMidnight, error: 'El descanso debe ser un entero mayor o igual a 0.' };
    const minutes = end - start - rest;
    if (minutes < 1 || minutes > 1440) return { minutes: null, crossesMidnight, error: 'La duración neta debe estar entre 1 y 1440 minutos.' };
    return { minutes, crossesMidnight, error: null };
  }, [startTime, endTime, breakMinutes]);

  async function handleSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(preview.error);
    if (preview.error) return;
    setSaving(true);
    try {
      const dateForTimes = workDate || dateInputValue(workday?.workDate ?? workday?.startTime ?? null) || todayInputValue();
      if (workday) {
        const payload: UpdateWorkdayPayload = {
          workDate: workDate ? localDateToIso(workDate) : null,
          startTime: startTime ? localDateToIso(dateForTimes, startTime) : null,
          endTime: endTime ? localDateToIso(dateForTimes, endTime, preview.crossesMidnight) : null,
          breakMinutes: Number(breakMinutes || '0'),
          description: description.trim() || null,
        };
        await updateWorkdayService(workday.id, payload);
      } else {
        const payload: CreateWorkdayPayload = { jobId, breakMinutes: Number(breakMinutes || '0') };
        if (workDate) payload.workDate = localDateToIso(workDate);
        if (startTime) payload.startTime = localDateToIso(dateForTimes, startTime);
        if (endTime) payload.endTime = localDateToIso(dateForTimes, endTime, preview.crossesMidnight);
        if (description.trim()) payload.description = description.trim();
        await createWorkdayService(payload);
      }
      await onSaved();
      onClose();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'No se pudo guardar la jornada.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose();
    }}>
      <section className="quick-add-modal" role="dialog" aria-modal="true" aria-labelledby="workday-form-title">
        <header className="quick-add-header">
          <h2 className="section-title" id="workday-form-title">{workday ? 'Editar jornada' : 'Añadir jornada'}</h2>
          <button type="button" className="modal-close-button" onClick={onClose} disabled={saving} aria-label="Cerrar ventana">×</button>
        </header>
        <form className="quick-add-form" onSubmit={handleSubmit}>
          <AiFormAssistBox<ParsedWorkdayFields>
            target="workday"
            placeholder="Ej. Ayer de 22:00 a 06:30 con 30 min de descanso, montaje"
            disabled={saving}
            onApplyFields={handleApplyAiFields}
          />
          <label className="form-field">
            <span>Fecha (opcional)</span>
            <input className="form-input" type="date" value={workDate} onChange={(event) => setWorkDate(event.target.value)} />
          </label>
          <div className="quick-add-field-grid">
            <label className="form-field">
              <span>Hora de entrada</span>
              <input className="form-input" type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} />
            </label>
            <label className="form-field">
              <span>Hora de salida</span>
              <input className="form-input" type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} />
            </label>
            <label className="form-field">
              <span>Descanso (minutos)</span>
              <input className="form-input" type="number" min="0" step="1" value={breakMinutes} onChange={(event) => setBreakMinutes(event.target.value)} />
            </label>
          </div>
          {preview.error ? <p className="feedback feedback-error">{preview.error}</p> : preview.minutes !== null ? (
            <p className="feedback feedback-success">Duración neta: <strong>{formatMinutesAsHoursAndMinutes(preview.minutes)}</strong>{preview.crossesMidnight ? ' (+1 día)' : ''}</p>
          ) : <p className="form-help">Sin horario completo se guardará como jornada incompleta y no sumará horas.</p>}
          <label className="form-field">
            <span>Notas (opcional)</span>
            <textarea className="form-input" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} />
          </label>
          {error && <p className="feedback feedback-error" role="alert">{error}</p>}
          <footer className="quick-add-actions">
            <button type="button" className="button button-secondary" onClick={onClose} disabled={saving}>Cancelar</button>
            <button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Guardando…' : workday ? 'Guardar cambios' : 'Guardar jornada'}</button>
          </footer>
        </form>
      </section>
    </div>
  );
}

// Modal para crear o editar una jornada con autocompletado por IA
export function WorkdayFormModal({ isOpen, jobId, workday, onClose, onSaved }: WorkdayFormModalProps) {
  if (!isOpen) return null;
  return (
    <WorkdayFormModalContent
      key={workday?.id ?? 'new-workday'}
      jobId={jobId}
      workday={workday}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}