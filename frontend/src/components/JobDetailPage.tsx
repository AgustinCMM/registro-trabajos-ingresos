import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PaymentsSection } from './PaymentsSection';
import { QuickAddModal, type QuickAddTab } from './QuickAddModal';
import { WorkdaysSection } from './WorkdaysSection';
import {
  deleteJobService,
  getJobByIdService,
  updateJobService,
} from '../services/job.service';
import type { JobItem, JobType } from '../types/rendimium.types';

function formatCurrency(val: number | null): string {
  if (val === null) return '—';
  return `${val.toFixed(2).replace('.', ',')} €`;
}

export function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [job, setJob] = useState<JobItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<JobType>('PROJECT');
  const [clientName, setClientName] = useState('');
  const [hourlyRate, setHourlyRate] = useState('');
  const [expectedIncome, setExpectedIncome] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [quickAddTab, setQuickAddTab] = useState<QuickAddTab>('workday');

  const modalJobs = useMemo(() => (job ? [job] : []), [job]);

  const loadJob = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const data = await getJobByIdService(id);
      setJob(data);
      setTitle(data.title);
      setType(data.type);
      setClientName(data.clientName ?? '');
      setHourlyRate(
        data.hourlyRate !== null && data.hourlyRate !== ''
          ? String(data.hourlyRate)
          : ''
      );
      setExpectedIncome(
        data.expectedIncome !== null && data.expectedIncome !== ''
          ? String(data.expectedIncome)
          : ''
      );
      setNotes(data.notes ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar el trabajo');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadJob();
  }, [loadJob]);

  async function handleSaveJob(e: React.SyntheticEvent<HTMLFormElement>) {
    if (!id) return;
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      await updateJobService(id, {
        title: title.trim(),
        type,
        clientName: clientName.trim() || null,
        hourlyRate: hourlyRate.trim() === '' ? null : Number(hourlyRate),
        expectedIncome:
          expectedIncome.trim() === '' ? null : Number(expectedIncome),
        notes: notes.trim() || null,
      });
      await loadJob();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar cambios');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus() {
    if (!id) return;
    try {
      setSaving(true);
      setError(null);
      await updateJobService(id, {
        status: job?.status === 'COMPLETED' ? 'ACTIVE' : 'COMPLETED',
      });
      await loadJob();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar estado');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteJob() {
    if (!id) return;
    const confirmed = window.confirm(
      `¿Eliminar «${job?.title ?? 'este trabajo'}»? Se borrarán también sus jornadas y cobros asociados.`
    );
    if (!confirmed) return;

    try {
      setError(null);
      await deleteJobService(id);
      navigate('/dashboard#trabajos');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar el trabajo');
    }
  }

  if (loading) {
    return (
      <div className="surface-card loading-state" role="status">
        Cargando trabajo…
      </div>
    );
  }

  if (!job) {
    return (
      <section className="surface-card section-card">
        <p className="error-text" role="alert">
          {error ?? 'Trabajo no encontrado'}
        </p>
        <Link className="btn-secondary" to="/dashboard">
          Volver al panel
        </Link>
      </section>
    );
  }

  return (
    <>
      <header className="detail-header">
        <div>
          <Link className="breadcrumb-link" to="/dashboard#trabajos">
            ← Trabajos / {job.title}
          </Link>
          <h2 className="page-title">{job.title}</h2>
          <div className="detail-badges">
            <span className="status-badge status-type">
              {job.type === 'EVENT' ? 'Evento' : job.type === 'EMPLOYMENT' ? 'Empleo' : 'Proyecto'}
            </span>
            <span
              className={`status-badge ${
                job.status === 'COMPLETED' ? 'status-complete' : 'status-pending'
              }`}
            >
              {job.status === 'COMPLETED' ? 'Completo' : 'Pendiente'}
            </span>
          </div>
        </div>

        <div className="detail-actions">
          <button
            type="button"
            className={`button ${job.status === 'COMPLETED' ? 'button-secondary' : 'button-primary'}`}
            onClick={() => void handleToggleStatus()}
            disabled={saving}
            role="switch"
            aria-checked={job.status === 'COMPLETED'}
          >
            {job.status === 'COMPLETED' ? 'Marcar como pendiente' : 'Marcar como completo'}
          </button>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => document.getElementById('editar-trabajo')?.scrollIntoView({ behavior: 'smooth' })}
          >
            Editar
          </button>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => {
              setQuickAddTab('workday');
              setIsQuickAddOpen(true);
            }}
          >
            + Jornada
          </button>
          <button
            type="button"
            className="button button-primary"
            onClick={() => {
              setQuickAddTab('payment');
              setIsQuickAddOpen(true);
            }}
          >
            + Cobro
          </button>
          <button
            type="button"
            className="button button-danger"
            onClick={() => void handleDeleteJob()}
            disabled={saving}
          >
            Eliminar
          </button>
        </div>
      </header>

      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}

      <section className="kpi-grid" aria-label="Métricas principales">
        <article className="surface-card kpi-card">
          <span className="kpi-label">Horas dedicadas</span>
          <strong className="kpi-value">
            {Number(job.metrics.workedHours.toFixed(2))
              .toString()
              .replace('.', ',')}{' '}
            h
          </strong>
          <span className="kpi-sub">
            {job.workdays.length}{' '}
            {job.workdays.length === 1 ? 'jornada registrada' : 'jornadas registradas'}
          </span>
        </article>

        <article className="surface-card kpi-card">
          <span className="kpi-label">Cobrado</span>
          <strong className="kpi-value">
            {formatCurrency(job.metrics.concreteIncome)}
          </strong>
          <span className="kpi-sub">Ingresos concretos consolidados</span>
        </article>

        <article className="surface-card kpi-card kpi-card-highlight">
          <span className="kpi-label">Rendimiento por hora</span>
          <strong className="kpi-value">
            {job.metrics.hourlyYield !== null
              ? `${job.metrics.hourlyYield.toFixed(2).replace('.', ',')} €/h`
              : '—'}
          </strong>
          <span className="kpi-sub">Basado en cobros recibidos y horas cerradas</span>
        </article>

        <article className="surface-card kpi-card">
          <span className="kpi-label">Acordado (estimado)</span>
          <strong className="kpi-value">
            {formatCurrency(job.secondaryMetrics.expectedIncome)}
          </strong>
          <span className="kpi-sub">
            Pendiente: {formatCurrency(job.secondaryMetrics.pendingPaymentsAmount)} ·
            Restante: {formatCurrency(job.secondaryMetrics.remainingExpectedIncome)}
          </span>
        </article>
      </section>

      <div className="detail-two-col">
        <WorkdaysSection
          workdays={job.workdays}
          onUpdated={loadJob}
        />
        <PaymentsSection
          payments={job.payments}
          onUpdated={loadJob}
        />
      </div>

      <section id="editar-trabajo" className="surface-card section-card">
        <h3 className="section-title">Editar trabajo y notas</h3>
        <form className="edit-job-form" onSubmit={handleSaveJob}>
          <label className="field-group">
            <span>Título</span>
            <input
              type="text"
              className="input-control"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </label>

          <label className="field-group">
            <span>Tipo de trabajo</span>
            <select
              className="input-control"
              value={type}
              onChange={(e) => setType(e.target.value as JobType)}
            >
              <option value="EVENT">Evento</option>
              <option value="PROJECT">Proyecto</option>
              <option value="EMPLOYMENT">Empleo</option>
            </select>
          </label>

          <label className="field-group">
            <span>Cliente</span>
            <input
              type="text"
              className="input-control"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
            />
          </label>

          <label className="field-group">
            <span>Tarifa por hora (€)</span>
            <input
              type="number"
              step="0.01"
              min="0"
              className="input-control"
              value={hourlyRate}
              onChange={(e) => setHourlyRate(e.target.value)}
            />
          </label>

          <label className="field-group">
            <span>Ingreso acordado / esperado (€, secundario)</span>
            <input
              type="number"
              step="0.01"
              min="0"
              className="input-control"
              value={expectedIncome}
              onChange={(e) => setExpectedIncome(e.target.value)}
            />
          </label>

          <label className="field-group field-span-2">
            <span>Notas</span>
            <textarea
              className="input-control"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>

          <div className="field-span-2">
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </section>

      <QuickAddModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        jobs={modalJobs}
        defaultTab={quickAddTab}
        defaultJobId={job.id}
        onSuccess={async (createdJob) => {
          if (createdJob) {
            navigate(`/jobs/${createdJob.id}`);
            return;
          }
          await loadJob();
        }}
      />
    </>
  );
}
