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
import { UiIcon } from './UiIcon';

interface SavedBatchSummary {
  createdCount: number;
  clients: string[];
  workdaysCount: number;
  paymentsCount: number;
  expectedTotal: number | null;
}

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
  const [savedSummary, setSavedSummary] = useState<SavedBatchSummary | null>(null);

  async function handleInterpret(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSavedSummary(null);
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
    setSavedSummary(null);
    setSaving(true);

    try {
      const response = await applyBatchWithAiService(draftJobs);
      const clients = [...new Set(draftJobs.map((job) => job.clientName?.trim()).filter((name): name is string => Boolean(name)))];
      const estimatedAmounts = draftJobs.map((job) => {
        if (job.expectedIncome !== null) return job.expectedIncome;
        if (job.hourlyRate === null) return null;
        const workedMinutes = job.workdays.reduce((total, workday) => {
          const preview = previewWorkday(workday.startTime, workday.endTime, workday.breakMinutes);
          return total + (preview.minutes ?? 0);
        }, 0);
        return job.hourlyRate * workedMinutes / 60;
      });
      const availableAmounts = estimatedAmounts.filter((amount): amount is number => amount !== null);
      const workdaysCount = draftJobs.reduce((total, job) => total + job.workdays.length, 0);
      const paymentsCount = draftJobs.reduce((total, job) => total + job.payments.length, 0);
      setDraftJobs([]);
      setPromptText('');
      setSavedSummary({
        createdCount: response.createdCount,
        clients,
        workdaysCount,
        paymentsCount,
        expectedTotal: availableAmounts.length
          ? Number(availableAmounts.reduce((total, amount) => total + amount, 0).toFixed(2))
          : null,
      });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'No se pudieron guardar los registros.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="form-stack assistant-page" aria-label="Asistente de IA para carga en lote">
      <article className="surface-card section-card assistant-intro-card">
        <header className="assistant-title-row">
          <div className="assistant-title-lockup">
            <UiIcon name="sparkles" />
            <h2 className="section-title">Asistente de IA</h2>
            <span className="ai-assist-badge">Autocompletado</span>
          </div>
          <span className="ai-assist-mode">Texto plano</span>
        </header>
        <p className="assistant-description">
          Describe uno o varios trabajos junto con sus jornadas y cobros en texto plano. Puedes incluir jornadas o cobros incompletos para completarlos después.
        </p>

        <form className="form-stack" onSubmit={handleInterpret}>
          <label className="form-field assistant-prompt-field">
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

          <div className="assistant-prompt-actions">
            <span className="assistant-hint"><UiIcon name="info" /> Detecta trabajos, jornadas y cobros automáticamente</span>
            <button
              type="submit"
              className="button button-primary"
              disabled={parsing || saving}
            >
              <UiIcon name="sparkles" />{parsing ? 'Interpretando…' : 'Interpretar con IA'}
            </button>
          </div>
        </form>

        {error && <p className="feedback feedback-error" role="alert">{error}</p>}
      </article>

      {savedSummary && (
        <article className="surface-card assistant-success-card">
          <div className="assistant-success-banner" role="status">
            <UiIcon name="circleCheck" width={22} height={22} />
            <div>
              <strong>Se {savedSummary.createdCount === 1 ? 'creó 1 trabajo' : `crearon ${savedSummary.createdCount} trabajos`} con sus jornadas y cobros</strong>
              <span>El borrador se guardó correctamente en tu lista de trabajos.</span>
            </div>
          </div>
          <div className="assistant-summary-chips">
            {savedSummary.clients.map((client) => (
              <span className="assistant-summary-chip" key={client}><UiIcon name="users" />Cliente: {client}</span>
            ))}
            <span className="assistant-summary-chip assistant-summary-chip-green"><UiIcon name="calendar" />{savedSummary.workdaysCount} {savedSummary.workdaysCount === 1 ? 'jornada registrada' : 'jornadas registradas'}</span>
            {savedSummary.paymentsCount > 0 && (
              <span className="assistant-summary-chip assistant-summary-chip-amber"><UiIcon name="creditCard" />{savedSummary.paymentsCount} {savedSummary.paymentsCount === 1 ? 'cobro registrado' : 'cobros registrados'}</span>
            )}
            {savedSummary.expectedTotal !== null && (
              <span className="assistant-summary-chip"><UiIcon name="tag" />Total: {savedSummary.expectedTotal.toFixed(2).replace('.', ',')} €</span>
            )}
          </div>
          <footer className="assistant-success-footer">
            <Link className="button button-secondary" to="/jobs">Ver en Trabajos <UiIcon name="arrowRight" /></Link>
          </footer>
        </article>
      )}

      {draftJobs.length > 0 && (
        <section className="form-stack" aria-label="Vista previa del lote">
          {draftJobs.map((job, jobIndex) => (
            <article className="surface-card section-card" key={`draft-job-${jobIndex}`}>
              <header className="records-heading">
                <div className="assistant-draft-title">
                  <h3 className="section-title">Trabajo #{jobIndex + 1}</h3>
                  <span className="assistant-draft-badge">Borrador de IA</span>
                </div>
                <button
                  type="button"
                  className="assistant-remove-button"
                  onClick={() => removeJobDraft(jobIndex)}
                  disabled={saving}
                >
                  <UiIcon name="trash" />Quitar trabajo
                </button>
              </header>

              <div className="quick-add-field-grid assistant-job-fields">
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
                  <span>Ingreso acordado / esperado (€)</span>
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
                <label className="form-field">
                  <span>Tarifa por hora acordada / esperada (€/h)</span>
                  <input
                    className="form-input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={job.hourlyRate ?? ''}
                    onChange={(event) => {
                      const val = event.target.value;
                      updateJobField(jobIndex, 'hourlyRate', val === '' ? null : Number(val));
                    }}
                    disabled={saving}
                  />
                </label>
                <label className="form-field">
                  <span>Notas (opcional)</span>
                  <input
                    className="form-input"
                    value={job.notes ?? ''}
                    onChange={(event) => updateJobField(jobIndex, 'notes', event.target.value || null)}
                    disabled={saving}
                  />
                </label>
              </div>

              <div className="form-stack">
                <div className="records-heading">
                  <h4><UiIcon name="calendar" />Jornadas ({job.workdays.length})</h4>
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
                    <div className={`surface-card assistant-draft-record${calc.isIncomplete ? ' is-incomplete' : ''}`} key={`job-${jobIndex}-w-${wIdx}`}>
                      <div className="quick-add-field-grid assistant-workday-fields">
                        <label className="form-field">
                          <span className="assistant-field-label"><UiIcon name="calendar" />Fecha</span>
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
                          <span className="assistant-field-label"><UiIcon name="clock" />Entrada</span>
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
                          <span className="assistant-field-label"><UiIcon name="clock" />Salida</span>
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
                        <label className="form-field assistant-description-field">
                          <span>Descripción (opcional)</span>
                          <input
                            className="form-input"
                            value={workday.description ?? ''}
                            onChange={(event) => updateWorkdayField(jobIndex, wIdx, { description: event.target.value || null })}
                            disabled={saving}
                          />
                        </label>
                      </div>
                      <div className="assistant-record-footer">
                        <p className={`assistant-duration-chip${calc.isIncomplete ? ' is-incomplete' : ''}`}>
                          {calc.isIncomplete || calc.minutes === null
                            ? 'Incompleta (sin horario cerrado)'
                            : `Duración: ${formatMinutesAsHoursAndMinutes(calc.minutes)}${calc.crossesMidnight ? ' (+1 día)' : ''}`}
                        </p>
                        <button
                          type="button"
                          className="assistant-remove-button"
                          onClick={() => removeWorkdayDraft(jobIndex, wIdx)}
                          disabled={saving}
                        >
                          <UiIcon name="trash" />Eliminar jornada
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="form-stack">
                <div className="records-heading">
                  <h4><UiIcon name="creditCard" />Cobros ({job.payments.length})</h4>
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
                  <div className="surface-card assistant-draft-record" key={`job-${jobIndex}-p-${pIdx}`}>
                    <div className="quick-add-field-grid assistant-payment-fields">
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
                        <span>Fecha (opcional)</span>
                        <input
                          className="form-input"
                          type="date"
                          value={payment.date ?? ''}
                          onChange={(event) => updatePaymentField(jobIndex, pIdx, { date: event.target.value || null })}
                          disabled={saving}
                        />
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
                    <div className="assistant-record-footer">
                      <p className={`assistant-duration-chip${payment.amount === null || payment.amount <= 0 ? ' is-incomplete' : ''}`}>
                      {payment.amount === null || payment.amount <= 0
                        ? 'Cobro incompleto (sin importe)'
                        : 'Cobro con importe'}
                      </p>
                      <button
                        type="button"
                        className="assistant-remove-button"
                        onClick={() => removePaymentDraft(jobIndex, pIdx)}
                        disabled={saving}
                      >
                        <UiIcon name="trash" />Eliminar cobro
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </article>
          ))}

          <div className="assistant-save-bar">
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
              <UiIcon name="check" />{saving ? 'Guardando…' : 'Guardar todo'}
            </button>
          </div>
        </section>
      )}
    </section>
  );
}
