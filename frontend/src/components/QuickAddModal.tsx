import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { createJobService } from '../services/job.service';
import { createPaymentService } from '../services/payment.service';
import { createWorkdayService } from '../services/workday.service';
import type {
  CreateJobPayload,
  CreatePaymentPayload,
  CreateWorkdayPayload,
  JobItem,
  JobType,
  PaymentStatus,
} from '../types/rendimium.types';

export type QuickAddTab = 'workday' | 'payment' | 'job';

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  jobs: JobItem[];
  defaultTab?: QuickAddTab;
  defaultJobId?: string;
  onSuccess: (createdJob?: JobItem) => void | Promise<void>;
}

interface DurationPreview {
  minutes: number | null;
  crossesMidnight: boolean;
  error: string | null;
}

function previewNetMinutes(
  startTime: string,
  endTime: string,
  breakRaw: string
): DurationPreview {
  if (!startTime || !endTime) {
    return { minutes: null, crossesMidnight: false, error: null };
  }

  const [startHour, startMinute] = startTime.split(':').map(Number);
  const [endHour, endMinute] = endTime.split(':').map(Number);
  const startMinutes = startHour * 60 + startMinute;
  let endMinutes = endHour * 60 + endMinute;
  const crossesMidnight = endMinutes <= startMinutes;
  if (crossesMidnight) endMinutes += 24 * 60;

  const breakMinutes = breakRaw.trim() === '' ? 0 : Number(breakRaw);
  if (!Number.isInteger(breakMinutes) || breakMinutes < 0) {
    return {
      minutes: null,
      crossesMidnight,
      error: 'El descanso debe ser un número entero de minutos mayor o igual a 0.',
    };
  }

  const netMinutes = endMinutes - startMinutes - breakMinutes;
  if (netMinutes < 1 || netMinutes > 24 * 60) {
    return {
      minutes: null,
      crossesMidnight,
      error: 'La duración neta debe estar entre 1 y 1440 minutos.',
    };
  }

  return { minutes: netMinutes, crossesMidnight, error: null };
}

function localDateToIso(date: string, time = '12:00'): string {
  return new Date(`${date}T${time}:00`).toISOString();
}

function getLocalDateString(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function localTimeToIso(date: string, time: string, addDay = false): string {
  const value = new Date(`${date}T${time}:00`);
  if (addDay) value.setDate(value.getDate() + 1);
  return value.toISOString();
}

export function QuickAddModal({
  isOpen,
  onClose,
  jobs,
  defaultTab = 'workday',
  defaultJobId,
  onSuccess,
}: QuickAddModalProps) {
  const [tab, setTab] = useState<QuickAddTab>(defaultTab);
  const [selectedJobId, setSelectedJobId] = useState(
    defaultJobId ?? jobs[0]?.id ?? ''
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [workDate, setWorkDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [breakMinutes, setBreakMinutes] = useState('0');
  const [workdayNotes, setWorkdayNotes] = useState('');

  const [amount, setAmount] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('PAID');
  const [paymentDate, setPaymentDate] = useState('');
  const [paymentConcept, setPaymentConcept] = useState('');

  const [jobTitle, setJobTitle] = useState('');
  const [jobType, setJobType] = useState<JobType>('PROJECT');
  const [jobClient, setJobClient] = useState('');
  const [expectedIncome, setExpectedIncome] = useState('');

  const durationPreview = useMemo(
    () => previewNetMinutes(startTime, endTime, breakMinutes),
    [startTime, endTime, breakMinutes]
  );

  useEffect(() => {
    if (!isOpen) return;
    setTab(defaultTab);
    setSelectedJobId(defaultJobId ?? jobs[0]?.id ?? '');
    setError(null);
  }, [defaultJobId, defaultTab, isOpen, jobs]);

  useEffect(() => {
    if (isOpen) return;
    setWorkDate('');
    setStartTime('');
    setEndTime('');
    setBreakMinutes('0');
    setWorkdayNotes('');
    setAmount('');
    setPaymentStatus('PAID');
    setPaymentDate('');
    setPaymentConcept('');
    setJobTitle('');
    setJobType('PROJECT');
    setJobClient('');
    setExpectedIncome('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose, submitting]);

  if (!isOpen) return null;

  const activeJobId = defaultJobId ?? selectedJobId;

  function clearFields() {
    setWorkDate('');
    setStartTime('');
    setEndTime('');
    setBreakMinutes('0');
    setWorkdayNotes('');
    setAmount('');
    setPaymentStatus('PAID');
    setPaymentDate('');
    setPaymentConcept('');
    setJobTitle('');
    setJobType('PROJECT');
    setJobClient('');
    setExpectedIncome('');
  }

  function handleClose() {
    if (submitting) return;
    setError(null);
    clearFields();
    onClose();
  }

  async function handleSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (tab === 'job') {
        const title = jobTitle.trim();
        if (!title) throw new Error('El nombre del trabajo es obligatorio.');

        const payload: CreateJobPayload = { title, type: jobType };
        if (jobClient.trim()) payload.clientName = jobClient.trim();
        if (expectedIncome.trim() !== '') {
          const parsed = Number(expectedIncome);
          if (!Number.isFinite(parsed) || parsed < 0) {
            throw new Error('El ingreso esperado debe ser un importe válido mayor o igual a 0.');
          }
          payload.expectedIncome = parsed;
        }

        const createdJob = await createJobService(payload);
        await onSuccess(createdJob);
      } else if (tab === 'workday') {
        if (!activeJobId) throw new Error('Selecciona un trabajo.');
        if (durationPreview.error) throw new Error(durationPreview.error);

        const payload: CreateWorkdayPayload = { jobId: activeJobId };
        const dateForTimes = workDate || getLocalDateString();
        if (workDate) payload.workDate = localDateToIso(workDate);
        if (startTime) payload.startTime = localTimeToIso(dateForTimes, startTime);
        if (endTime) {
          const crossesMidnight = Boolean(
            startTime && durationPreview.crossesMidnight
          );
          payload.endTime = localTimeToIso(dateForTimes, endTime, crossesMidnight);
        }
        if (breakMinutes.trim() !== '') {
          payload.breakMinutes = Number(breakMinutes);
        }
        if (workdayNotes.trim()) payload.description = workdayNotes.trim();

        await createWorkdayService(payload);
        await onSuccess();
      } else {
        if (!activeJobId) throw new Error('Selecciona un trabajo.');

        const payload: CreatePaymentPayload = {
          jobId: activeJobId,
          status: paymentStatus,
        };
        if (amount.trim() !== '') {
          const parsed = Number(amount);
          if (!Number.isFinite(parsed) || parsed < 0) {
            throw new Error('El importe debe ser válido y mayor o igual a 0.');
          }
          payload.amount = parsed;
        }
        if (paymentDate) {
          const paymentDateIso = localDateToIso(paymentDate);
          if (paymentStatus === 'PAID') payload.paidAt = paymentDateIso;
          if (paymentStatus === 'PENDING') payload.dueDate = paymentDateIso;
        }
        if (paymentConcept.trim()) payload.notes = paymentConcept.trim();

        await createPaymentService(payload);
        await onSuccess();
      }

      clearFields();
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'No se pudo guardar el registro.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const tabs: { id: QuickAddTab; label: string }[] = [
    { id: 'workday', label: 'Jornada' },
    { id: 'payment', label: 'Cobro' },
    { id: 'job', label: 'Trabajo' },
  ];

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <section
        className="quick-add-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-add-title"
      >
        <header className="quick-add-header">
          <h2 className="section-title" id="quick-add-title">Agregar</h2>
          <button
            type="button"
            className="modal-close-button"
            onClick={handleClose}
            aria-label="Cerrar ventana"
            disabled={submitting}
          >
            ×
          </button>
        </header>

        <div className="quick-add-tabs" role="tablist" aria-label="Tipo de registro">
          {tabs.map((item) => (
            <button
              key={item.id}
              id={`quick-add-tab-${item.id}`}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              aria-controls="quick-add-panel"
              className={tab === item.id ? 'is-active' : ''}
              disabled={item.id !== 'job' && jobs.length === 0}
              onClick={() => {
                setTab(item.id);
                setError(null);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form
          id="quick-add-panel"
          className="quick-add-form"
          role="tabpanel"
          aria-labelledby={`quick-add-tab-${tab}`}
          onSubmit={handleSubmit}
        >
          {tab !== 'job' && (
            <label className="form-field">
              <span>Trabajo</span>
              <select
                className="form-input"
                value={activeJobId}
                onChange={(event) => setSelectedJobId(event.target.value)}
                required
              >
                <option value="" disabled>Selecciona un trabajo</option>
                {jobs.map((job) => (
                  <option key={job.id} value={job.id}>{job.title}</option>
                ))}
              </select>
            </label>
          )}

          {tab === 'workday' && (
            <>
              <label className="form-field">
                <span>Fecha (opcional)</span>
                <input
                  className="form-input"
                  type="date"
                  value={workDate}
                  onChange={(event) => setWorkDate(event.target.value)}
                />
              </label>
              <div className="quick-add-field-grid">
                <label className="form-field">
                  <span>Hora de entrada</span>
                  <input
                    className="form-input"
                    type="time"
                    value={startTime}
                    onChange={(event) => setStartTime(event.target.value)}
                  />
                </label>
                <label className="form-field">
                  <span>Hora de salida</span>
                  <input
                    className="form-input"
                    type="time"
                    value={endTime}
                    onChange={(event) => setEndTime(event.target.value)}
                  />
                </label>
                <label className="form-field">
                  <span>Descanso (minutos)</span>
                  <input
                    className="form-input"
                    type="number"
                    min={0}
                    step={1}
                    value={breakMinutes}
                    onChange={(event) => setBreakMinutes(event.target.value)}
                  />
                </label>
              </div>
              {durationPreview.error ? (
                <p className="feedback feedback-error" role="alert">{durationPreview.error}</p>
              ) : durationPreview.minutes !== null ? (
                <p className="feedback feedback-success">
                  Duración neta: <strong>{(durationPreview.minutes / 60).toFixed(2)} h</strong>
                  {' '}({durationPreview.minutes} min)
                  {durationPreview.crossesMidnight ? ' (+1 día)' : ''}
                </p>
              ) : (
                <p className="form-help">
                  Sin horario cerrado se guardará como jornada incompleta y no sumará horas.
                </p>
              )}
              <label className="form-field">
                <span>Notas (opcional)</span>
                <input
                  className="form-input"
                  type="text"
                  value={workdayNotes}
                  onChange={(event) => setWorkdayNotes(event.target.value)}
                  placeholder="Ej. Montaje, guardia nocturna..."
                />
              </label>
            </>
          )}

          {tab === 'payment' && (
            <>
              <div className="quick-add-field-grid">
                <label className="form-field">
                  <span>Importe (€)</span>
                  <input
                    className="form-input"
                    type="number"
                    min={0}
                    step="0.01"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="Opcional"
                  />
                </label>
                <label className="form-field">
                  <span>Estado</span>
                  <select
                    className="form-input"
                    value={paymentStatus}
                    onChange={(event) => setPaymentStatus(event.target.value as PaymentStatus)}
                  >
                    <option value="PAID">Recibido</option>
                    <option value="PENDING">Pendiente</option>
                    <option value="CANCELLED">Anulado</option>
                  </select>
                </label>
              </div>
              <label className="form-field">
                <span>{paymentStatus === 'PENDING' ? 'Fecha prevista (opcional)' : 'Fecha del cobro (opcional)'}</span>
                <input
                  className="form-input"
                  type="date"
                  value={paymentDate}
                  onChange={(event) => setPaymentDate(event.target.value)}
                />
              </label>
              <label className="form-field">
                <span>Concepto o notas (opcional)</span>
                <input
                  className="form-input"
                  type="text"
                  value={paymentConcept}
                  onChange={(event) => setPaymentConcept(event.target.value)}
                  placeholder="Ej. Anticipo, entrega final..."
                />
              </label>
            </>
          )}

          {tab === 'job' && (
            <>
              <label className="form-field">
                <span>Nombre del trabajo</span>
                <input
                  className="form-input"
                  type="text"
                  value={jobTitle}
                  onChange={(event) => setJobTitle(event.target.value)}
                  placeholder="Ej. Web para Estudio Lumen"
                  required
                  autoFocus
                />
              </label>
              <label className="form-field">
                <span>Tipo</span>
                <select
                  className="form-input"
                  value={jobType}
                  onChange={(event) => setJobType(event.target.value as JobType)}
                >
                  <option value="EVENT">Evento</option>
                  <option value="PROJECT">Proyecto</option>
                  <option value="EMPLOYMENT">Empleo</option>
                </select>
              </label>
              <div className="quick-add-field-grid">
                <label className="form-field">
                  <span>Cliente (opcional)</span>
                  <input
                    className="form-input"
                    type="text"
                    value={jobClient}
                    onChange={(event) => setJobClient(event.target.value)}
                  />
                </label>
                <label className="form-field">
                  <span>Ingreso esperado (€)</span>
                  <input
                    className="form-input"
                    type="number"
                    min={0}
                    step="0.01"
                    value={expectedIncome}
                    onChange={(event) => setExpectedIncome(event.target.value)}
                  />
                </label>
              </div>
              <p className="form-help">
                Podrás completar las jornadas, cobros y el resto de los datos en la página del trabajo.
              </p>
            </>
          )}

          {error && <p className="feedback feedback-error" role="alert">{error}</p>}

          <footer className="quick-add-actions">
            <button
              type="button"
              className="button button-secondary"
              onClick={handleClose}
              disabled={submitting}
            >
              Cancelar
            </button>
            <button type="submit" className="button button-primary" disabled={submitting}>
              {submitting ? 'Guardando…' : tab === 'job' ? 'Crear trabajo' : 'Guardar'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
