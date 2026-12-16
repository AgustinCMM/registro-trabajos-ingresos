// Página del asistente de IA para crear uno o varios trabajos con jornadas y cobros desde texto plano.

import type React from 'react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  applyBatchWithAiService,
  parseBatchWithAiService,
  type BatchJobDraft,
  type BatchJobType,
  type BatchPaymentMethod,
  type BatchPaymentStatus,
} from '../services/ai.service';
import { formatMinutesAsHoursAndMinutes } from '../utils/time.util';

// Calcula duración neta con cruce de medianoche para mostrar estado en la vista previa
function previewWorkday(startTime: string | null, endTime: string | null, breakMinutes: number) {
  if (!startTime || !endTime) {
    return { minutes: null as number | null, crossesMidnight: false, isIncomplete: true };
  }

  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  const startMin = sh * 60 + sm;
  let endMin = eh * 60 + em;
  const crossesMidnight = endMin <= startMin;
  if (crossesMidnight) endMin += 1440;

  const net = endMin - startMin - breakMinutes;
  if (net < 1 || net > 1440) {
    return { minutes: null, crossesMidnight, isIncomplete: true };
  }
  return { minutes: net, crossesMidnight, isIncomplete: false };
}

export function AiAssistantPage() {
  const [promptText, setPromptText] = useState('');
  const [draftJobs, setDraftJobs] = useState<BatchJobDraft[]>([]);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleInterpret(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setParsing(true);

    try {
      const jobs = await parseBatchWithAiService(promptText);
      setDraftJobs(jobs);
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : 'No se pudo interpretar el texto.');
    } finally {
      setParsing(false);
    }
  }

  function updateJobField<K extends keyof BatchJobDraft>(
    jobIndex: number,
    field: K,
    value: BatchJobDraft[K]
  ) {
    setDraftJobs((prev) =>
      prev.map((job, idx) => (idx === jobIndex ? { ...job, [field]: value } : job))
    );
  }

  function removeJobDraft(jobIndex: number) {
    setDraftJobs((prev) => prev.filter((_, idx) => idx !== jobIndex));
  }

  function updateWorkdayField(
    jobIndex: number,
    workdayIndex: number,
    patch: Partial<BatchJobDraft['workdays'][number]>
  ) {
    setDraftJobs((prev) =>
      prev.map((job, idx) => {
        if (idx !== jobIndex) return job;
        return {
          ...job,
          workdays: job.workdays.map((w, wIdx) => (wIdx === workdayIndex ? { ...w, ...patch } : w)),
        };
      })
    );
  }

  function addWorkdayDraft(jobIndex: number) {
    setDraftJobs((prev) =>
      prev.map((job, idx) =>
        idx === jobIndex
          ? {
              ...job,
              workdays: [
                ...job.workdays,
                { workDate: null, startTime: null, endTime: null, breakMinutes: 0, description: null },
              ],
            }
          : job
      )
    );
  }

  function removeWorkdayDraft(jobIndex: number, workdayIndex: number) {
    setDraftJobs((prev) =>
      prev.map((job, idx) =>
        idx === jobIndex
          ? { ...job, workdays: job.workdays.filter((_, wIdx) => wIdx !== workdayIndex) }
          : job
      )
    );
  }

  function updatePaymentField(
    jobIndex: number,
    paymentIndex: number,
    patch: Partial<BatchJobDraft['payments'][number]>
  ) {
    setDraftJobs((prev) =>
      prev.map((job, idx) => {
        if (idx !== jobIndex) return job;
        return {
          ...job,
          payments: job.payments.map((p, pIdx) => (pIdx === paymentIndex ? { ...p, ...patch } : p)),
        };
      })
    );
  }

  function addPaymentDraft(jobIndex: number) {
    setDraftJobs((prev) =>
      prev.map((job, idx) =>
        idx === jobIndex
          ? {
              ...job,
              payments: [
                ...job.payments,
                { amount: null, status: 'PENDING', method: null, date: null, notes: null },
              ],
            }
          : job
      )
    );
  }

  function removePaymentDraft(jobIndex: number, paymentIndex: number) {
    setDraftJobs((prev) =>
      prev.map((job, idx) =>
        idx === jobIndex
          ? { ...job, payments: job.payments.filter((_, pIdx) => pIdx !== paymentIndex) }
          : job
      )
    );
  }

  async function handleSaveBatch() {
    setError(null);
    setSuccessMessage(null);
    setSaving(true);

    try {
      const response = await applyBatchWithAiService(draftJobs);
      setDraftJobs([]);
      setPromptText('');
      setSuccessMessage(
        `Se ${response.createdCount === 1 ? 'creó 1 trabajo' : `crearon ${response.createdCount} trabajos`} con sus jornadas y cobros.`
      );
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'No se pudieron guardar los registros.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="form-stack" aria-label="Asistente de IA para carga en lote">
      <article className="surface-card section-card">
        <h2 className="section-title">Asistente de IA</h2>
        <p className="section-caption">
          Describe uno o varios trabajos junto con sus jornadas y cobros en texto plano. Puedes incluir jornadas o cobros incompletos para completarlos después.
        </p>

        <form className="form-stack" onSubmit={handleInterpret}>
          <label className="form-field">
            <span>Descripción en texto plano</span>
            <textarea
              className="form-input"
              rows={5}
              value={promptText}
              onChange={(event) => setPromptText(event.target.value)}
              placeholder="Ej. Servicio de soporte para Clínica Norte (600 €): jornada el 2026-12-10 de 09:00 a 14:00 con 30 min de descanso, otra jornada sin horario, y cobro pendiente de 300 € por transferencia."
              disabled={parsing || saving}
              required
            />
          </label>

          <div className="quick-add-actions">
            <button
              type="submit"
              className="button button-primary"
              disabled={parsing || saving}
            >
              {parsing ? 'Interpretando…' : 'Interpretar con IA'}
            </button>
          </div>
        </form>

        {error && <p className="feedback feedback-error" role="alert">{error}</p>}
        {successMessage && (
          <div className="feedback feedback-success" role="status">
            <p>{successMessage}</p>
            <Link className="breadcrumb-link" to="/jobs">Ver en Trabajos →</Link>
          </div>
        )}
      </article>

      {draftJobs.length > 0 && (
        <section className="form-stack" aria-label="Vista previa del lote">
          {draftJobs.map((job, jobIndex) => (
            <article className="surface-card section-card" key={`draft-job-${jobIndex}`}>
              <header className="records-heading">
                <h3 className="section-title">Trabajo #{jobIndex + 1}</h3>
                <button
                  type="button"
                  className="text-action text-action-danger"
                  onClick={() => removeJobDraft(jobIndex)}
                  disabled={saving}
                >
                  Quitar trabajo
                </button>
              </header>

              <div className="quick-add-field-grid">
                <label className="form-field">
                  <span>Nombre del trabajo</span>
                  <input
                    className="form-input"
                    value={job.title}
                    onChange={(event) => updateJobField(jobIndex, 'title', event.target.value)}
                    disabled={saving}
                    required
                  />
                </label>

                <label className="form-field">
                  <span>Tipo</span>
                  <select
                    className="form-input"
                    value={job.type}
                    onChange={(event) => updateJobField(jobIndex, 'type', event.target.value as BatchJobType)}
                    disabled={saving}
                  >
                    <option value="EMPLOYMENT">Asalariado</option>
                    <option value="PROJECT">Proyecto</option>
                    <option value="EVENT">Evento</option>
                    <option value="SERVICE">Servicio</option>
                  </select>
                </label>

                <label className="form-field">
                  <span>Cliente (opcional)</span>
                  <input
                    className="form-input"
                    value={job.clientName ?? ''}
                    onChange={(event) =>
                      updateJobField(jobIndex, 'clientName', event.target.value.trim() || null)
                    }
                    disabled={saving}
                  />
                </label>

                <label className="form-field">
                  <span>Ingreso esperado (€)</span>
                  <input
                    className="form-input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={job.expectedIncome ?? ''}
                    onChange={(event) => {
                      const val = event.target.value;
                      updateJobField(jobIndex, 'expectedIncome', val === '' ? null : Number(val));
                    }}
                    disabled={saving}
                  />
                </label>
              </div>

              <div className="form-stack">
                <div className="records-heading">
                  <h4>Jornadas ({job.workdays.length})</h4>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => addWorkdayDraft(jobIndex)}
                    disabled={saving}
                  >
                    ＋ Jornada
                  </button>
                </div>

                {job.workdays.map((workday, wIdx) => {
                  const calc = previewWorkday(workday.startTime, workday.endTime, workday.breakMinutes);
                  return (
                    <div className="surface-card" key={`job-${jobIndex}-w-${wIdx}`}>
                      <div className="quick-add-field-grid">
                        <label className="form-field">
                          <span>Fecha</span>
                          <input
                            className="form-input"
                            type="date"
                            value={workday.workDate ?? ''}
                            onChange={(event) =>
                              updateWorkdayField(jobIndex, wIdx, {
                                workDate: event.target.value || null,
                              })
                            }
                            disabled={saving}
                          />
                        </label>
                        <label className="form-field">
                          <span>Entrada</span>
                          <input
                            className="form-input"
                            type="time"
                            value={workday.startTime ?? ''}
                            onChange={(event) =>
                              updateWorkdayField(jobIndex, wIdx, {
                                startTime: event.target.value || null,
                              })
                            }
                            disabled={saving}
                          />
                        </label>
                        <label className="form-field">
                          <span>Salida</span>
                          <input
                            className="form-input"
                            type="time"
                            value={workday.endTime ?? ''}
                            onChange={(event) =>
                              updateWorkdayField(jobIndex, wIdx, {
                                endTime: event.target.value || null,
                              })
                            }
                            disabled={saving}
                          />
                        </label>
                        <label className="form-field">
                          <span>Descanso (min)</span>
                          <input
                            className="form-input"
                            type="number"
                            min="0"
                            step="1"
                            value={workday.breakMinutes}
                            onChange={(event) =>
                              updateWorkdayField(jobIndex, wIdx, {
                                breakMinutes: Math.max(0, Number(event.target.value) || 0),
                              })
                            }
                            disabled={saving}
                          />
                        </label>
                      </div>
                      <p className="section-caption">
                        {calc.isIncomplete || calc.minutes === null
                          ? 'Incompleta (sin horario cerrado)'
                          : `Duración: ${formatMinutesAsHoursAndMinutes(calc.minutes)}${calc.crossesMidnight ? ' (+1 día)' : ''}`}
                      </p>
                      <button
                        type="button"
                        className="text-action text-action-danger"
                        onClick={() => removeWorkdayDraft(jobIndex, wIdx)}
                        disabled={saving}
                      >
                        Eliminar jornada
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="form-stack">
                <div className="records-heading">
                  <h4>Cobros ({job.payments.length})</h4>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => addPaymentDraft(jobIndex)}
                    disabled={saving}
                  >
                    ＋ Cobro
                  </button>
                </div>

                {job.payments.map((payment, pIdx) => (
                  <div className="surface-card" key={`job-${jobIndex}-p-${pIdx}`}>
                    <div className="quick-add-field-grid">
                      <label className="form-field">
                        <span>Importe (€)</span>
                        <input
                          className="form-input"
                          type="number"
                          min="0"
                          step="0.01"
                          value={payment.amount ?? ''}
                          onChange={(event) => {
                            const val = event.target.value;
                            updatePaymentField(jobIndex, pIdx, {
                              amount: val === '' ? null : Number(val),
                            });
                          }}
                          placeholder="Opcional"
                          disabled={saving}
                        />
                      </label>
                      <label className="form-field">
                        <span>Estado</span>
                        <select
                          className="form-input"
                          value={payment.status}
                          onChange={(event) =>
                            updatePaymentField(jobIndex, pIdx, {
                              status: event.target.value as BatchPaymentStatus,
                            })
                          }
                          disabled={saving}
                        >
                          <option value="PAID">Recibido</option>
                          <option value="PENDING">Pendiente</option>
                          <option value="CANCELLED">Anulado</option>
                        </select>
                      </label>
                      <label className="form-field">
                        <span>Forma de pago</span>
                        <select
                          className="form-input"
                          value={payment.method ?? ''}
                          onChange={(event) =>
                            updatePaymentField(jobIndex, pIdx, {
                              method: (event.target.value || null) as BatchPaymentMethod | null,
                            })
                          }
                          disabled={saving}
                        >
                          <option value="">Sin especificar</option>
                          <option value="CASH">Efectivo</option>
                          <option value="TRANSFER">Transferencia</option>
                        </select>
                      </label>
                      <label className="form-field">
                        <span>Concepto / notas</span>
                        <input
                          className="form-input"
                          value={payment.notes ?? ''}
                          onChange={(event) =>
                            updatePaymentField(jobIndex, pIdx, {
                              notes: event.target.value.trim() || null,
                            })
                          }
                          disabled={saving}
                        />
                      </label>
                    </div>
                    <p className="section-caption">
                      {payment.amount === null || payment.amount <= 0
                        ? 'Cobro incompleto (sin importe)'
                        : 'Cobro con importe'}
                    </p>
                    <button
                      type="button"
                      className="text-action text-action-danger"
                      onClick={() => removePaymentDraft(jobIndex, pIdx)}
                      disabled={saving}
                    >
                      Eliminar cobro
                    </button>
                  </div>
                ))}
              </div>
            </article>
          ))}

          <div className="quick-add-actions">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setDraftJobs([])}
              disabled={saving}
            >
              Descartar borrador
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={() => void handleSaveBatch()}
              disabled={saving}
            >
              {saving ? 'Guardando…' : 'Guardar todo'}
            </button>
          </div>
        </section>
      )}
    </section>
  );
}