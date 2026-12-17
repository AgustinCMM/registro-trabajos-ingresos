import type React from 'react';
import { useState } from 'react';
import { createJobService, updateJobService } from '../services/job.service';
import type { ParsedJobFields } from '../services/ai.service';
import type { JobItem, JobType } from '../types/rendimium.types';
import { AiFormAssistBox } from './AiFormAssistBox';

interface JobFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (job: JobItem) => void | Promise<void>;
  job?: JobItem;
}

function JobFormModalContent({
  onClose,
  onSaved,
  job,
}: Omit<JobFormModalProps, 'isOpen'>) {
  const [title, setTitle] = useState(job?.title ?? '');
  const [type, setType] = useState<JobType>(job?.type ?? 'PROJECT');
  const [clientName, setClientName] = useState(job?.clientName ?? '');
  const [expectedIncome, setExpectedIncome] = useState(
    job?.expectedIncome == null ? '' : String(job.expectedIncome)
  );
  const [hourlyRate, setHourlyRate] = useState(
    job?.hourlyRate == null ? '' : String(job.hourlyRate)
  );
  const [notes, setNotes] = useState(job?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Aplica únicamente los campos detectados por el asistente sin borrar otros valores
  function handleApplyAiFields(fields: ParsedJobFields) {
    if (fields.title) setTitle(fields.title);
    if (fields.type) setType(fields.type);
    if (fields.clientName) setClientName(fields.clientName);
    if (fields.expectedIncome !== null && fields.expectedIncome !== undefined) {
      setExpectedIncome(String(fields.expectedIncome));
    }
    if (fields.hourlyRate !== null && fields.hourlyRate !== undefined) {
      setHourlyRate(String(fields.hourlyRate));
    }
    if (fields.notes) setNotes(fields.notes);
  }

  async function handleSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('El nombre del trabajo es obligatorio.');
      return;
    }

    const expected = expectedIncome.trim() === '' ? null : Number(expectedIncome);
    const rate = hourlyRate.trim() === '' ? null : Number(hourlyRate);
    if (expected !== null && (!Number.isFinite(expected) || expected < 0)) {
      setError('El ingreso acordado debe ser un importe válido mayor o igual a 0.');
      return;
    }
    if (rate !== null && (!Number.isFinite(rate) || rate < 0)) {
      setError('La tarifa por hora debe ser válida y mayor o igual a 0.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: cleanTitle,
        type,
        clientName: clientName.trim() || null,
        expectedIncome: expected,
        hourlyRate: rate,
        notes: notes.trim() || null,
      };
      const saved = job
        ? await updateJobService(job.id, payload)
        : await createJobService(payload);
      await onSaved(saved);
      onClose();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'No se pudo guardar el trabajo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose();
    }}>
      <section className="quick-add-modal" role="dialog" aria-modal="true" aria-labelledby="job-form-title">
        <header className="quick-add-header">
          <h2 className="section-title" id="job-form-title">{job ? 'Editar trabajo' : 'Nuevo trabajo'}</h2>
          <button type="button" className="modal-close-button" onClick={onClose} disabled={saving} aria-label="Cerrar ventana">×</button>
        </header>
        <form className="quick-add-form" onSubmit={handleSubmit}>
          <AiFormAssistBox<ParsedJobFields>
            target="job"
            placeholder="Ej. Servicio de diseño web para Estudio Norte por 1200 € o 35 €/h"
            disabled={saving}
            onApplyFields={handleApplyAiFields}
          />
          <label className="form-field">
            <span>Nombre del trabajo</span>
            <input className="form-input" value={title} onChange={(event) => setTitle(event.target.value)} required autoFocus />
          </label>
          <label className="form-field">
            <span>Tipo de trabajo</span>
            <select className="form-input" value={type} onChange={(event) => setType(event.target.value as JobType)}>
              <option value="EMPLOYMENT">Asalariado</option>
              <option value="EVENT">Evento</option>
              <option value="PROJECT">Proyecto</option>
              <option value="SERVICE">Servicio</option>
            </select>
          </label>
          <div className="quick-add-field-grid">
            <label className="form-field">
              <span>Cliente (opcional)</span>
              <input className="form-input" value={clientName} onChange={(event) => setClientName(event.target.value)} />
            </label>
            <label className="form-field">
              <span>Ingreso acordado / esperado (€)</span>
              <input className="form-input" type="number" min="0" step="0.01" value={expectedIncome} onChange={(event) => setExpectedIncome(event.target.value)} />
            </label>
            <label className="form-field">
              <span>Tarifa por hora acordada / esperada (€/h)</span>
              <input className="form-input" type="number" min="0" step="0.01" value={hourlyRate} onChange={(event) => setHourlyRate(event.target.value)} />
            </label>
          </div>
          <label className="form-field">
            <span>Notas (opcional)</span>
            <textarea className="form-input" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </label>
          {error && <p className="feedback feedback-error" role="alert">{error}</p>}
          <footer className="quick-add-actions">
            <button type="button" className="button button-secondary" onClick={onClose} disabled={saving}>Cancelar</button>
            <button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Guardando…' : job ? 'Guardar cambios' : 'Crear trabajo'}</button>
          </footer>
        </form>
      </section>
    </div>
  );
}

// Modal para crear o editar un trabajo con soporte de autocompletado por IA
export function JobFormModal({ isOpen, onClose, onSaved, job }: JobFormModalProps) {
  if (!isOpen) return null;
  return (
    <JobFormModalContent
      key={job?.id ?? 'new-job'}
      onClose={onClose}
      onSaved={onSaved}
      job={job}
    />
  );
}