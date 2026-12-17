import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ConfirmationModal } from './ConfirmationModal';
import { JobFormModal } from './JobFormModal';
import { PaymentsSection } from './PaymentsSection';
import { PaymentFormModal } from './PaymentFormModal';
import { WorkdayFormModal } from './WorkdayFormModal';
import { WorkdaysSection } from './WorkdaysSection';
import { UiIcon } from './UiIcon';
import {
  deleteJobService,
  getJobByIdService,
  updateJobService,
} from '../services/job.service';
import type { JobItem, JobType } from '../types/rendimium.types';
import { formatHoursAsHoursAndMinutes } from '../utils/time.util';

function formatCurrency(value: number | string | null): string {
  if (value === null || value === '') return '—';
  return `${Number(value).toFixed(2).replace('.', ',')} €`;
}

function getJobTypeLabel(type: JobType): string {
  if (type === 'EMPLOYMENT') return 'Asalariado';
  if (type === 'EVENT') return 'Evento';
  if (type === 'SERVICE') return 'Servicio';
  return 'Proyecto';
}

function getJobStartDateLabel(job: JobItem): string {
  const timestamps = job.workdays
    .map((workday) => workday.workDate ?? workday.startTime)
    .filter((value): value is string => Boolean(value))
    .map((value) => new Date(value).getTime())
    .filter((ts) => Number.isFinite(ts));

  const startTs = timestamps.length > 0 ? Math.min(...timestamps) : new Date(job.createdAt).getTime();
  if (!Number.isFinite(startTs)) return '—';
  return new Date(startTs).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function JobDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [job, setJob] = useState<JobItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [isJobModalOpen, setIsJobModalOpen] = useState(false);
  const [isWorkdayModalOpen, setIsWorkdayModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const loadJob = useCallback(async () => {
    if (!slug) return;
    try {
      const loadedJob = await getJobByIdService(slug);
      setError(null);
      setJob(loadedJob);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Error al cargar el trabajo.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    let isMounted = true;

    getJobByIdService(slug)
      .then((loadedJob) => {
        if (!isMounted) return;
        setError(null);
        setJob(loadedJob);
      })
      .catch((loadError: unknown) => {
        if (!isMounted) return;
        setError(loadError instanceof Error ? loadError.message : 'Error al cargar el trabajo.');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [slug]);

  async function handleToggleStatus() {
    if (!job) return;
    setSaving(true);
    try {
      await updateJobService(job.id, { status: job.status === 'COMPLETED' ? 'ACTIVE' : 'COMPLETED' });
      await loadJob();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Error al actualizar el estado.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteJob() {
    if (!job) return;
    setSaving(true);
    try {
      await deleteJobService(job.id);
      navigate('/jobs');
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Error al eliminar el trabajo.');
      setIsDeleteModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function refreshAfterJobSave(savedJob: JobItem) {
    setJob(savedJob);
    setIsJobModalOpen(false);
    navigate(savedJob.detailPath, { replace: true });
  }

  if (loading) return <div className="surface-card loading-state" role="status">Cargando trabajo…</div>;

  if (!job) {
    return (
      <section className="surface-card section-card">
        <p className="error-text" role="alert">{error ?? 'Trabajo no encontrado.'}</p>
        <Link className="btn-secondary" to="/jobs">← Trabajos</Link>
      </section>
    );
  }

  const hasAgreedAmounts = job.expectedIncome !== null || job.hourlyRate !== null;
  const estimateItems = [
    ...(job.expectedIncome !== null
      ? [
          { label: 'Ingreso acordado', value: formatCurrency(job.expectedIncome) },
          { label: 'Restante acordado', value: formatCurrency(job.secondaryMetrics.remainingExpectedIncome) },
        ]
      : []),
    ...(job.hourlyRate !== null
      ? [
          { label: 'Tarifa acordada', value: `${formatCurrency(job.hourlyRate)}/h` },
          {
            label: 'Total esperado según horas',
            value: formatCurrency(job.secondaryMetrics.expectedIncomeFromHourlyRate),
          },
        ]
      : []),
  ];

  const startDateLabel = getJobStartDateLabel(job);
  const workdaysSummary = `${job.workdays.length} ${job.workdays.length === 1 ? 'jornada' : 'jornadas'}`;
  const paymentsSummary = `${job.payments.length} ${job.payments.length === 1 ? 'ingreso' : 'ingresos'}`;

  return (
    <>
      <header className="detail-header detail-header-corrected">
        <div className="detail-heading-main">
          <Link className="breadcrumb-link" to="/jobs">← Trabajos</Link>
          <h2 className="page-title">{job.title}</h2>
          <p className="detail-subtitle">
            Inicio {startDateLabel} · {workdaysSummary} · {paymentsSummary}
          </p>
          <div className="detail-meta-line">
            <span className={`status-badge job-type-pill job-type-${job.type.toLowerCase()}`}>{getJobTypeLabel(job.type)}</span>
            <span className={`status-badge ${job.status === 'COMPLETED' ? 'status-complete' : 'status-pending'}`}>
              {job.status === 'COMPLETED' ? 'Completo' : 'Pendiente'}
            </span>
            {job.hasPendingData && (
              <span className="status-badge status-pending">Datos por completar</span>
            )}
            <button
              type="button"
              className="button button-status-toggle"
              role="switch"
              aria-checked={job.status === 'COMPLETED'}
              onClick={() => void handleToggleStatus()}
              disabled={saving}
            >
              <UiIcon name={job.status === 'COMPLETED' ? 'clock' : 'circleCheck'} />
              {job.status === 'COMPLETED' ? 'Marcar como pendiente' : 'Marcar como completo'}
            </button>
          </div>
        </div>
        <div className="detail-actions">
          <button type="button" className="button button-secondary" onClick={() => setIsJobModalOpen(true)}><UiIcon name="edit" /> Editar</button>
          <button type="button" className="button button-secondary" onClick={() => setIsWorkdayModalOpen(true)}>＋ Jornada</button>
          <button type="button" className="button button-primary" onClick={() => setIsPaymentModalOpen(true)}>＋ Cobro</button>
        </div>
      </header>

      {error && <p className="error-text" role="alert">{error}</p>}

      <section className="kpi-grid" aria-label="Métricas principales">
        <article className="surface-card kpi-card">
          <span className="kpi-label"><UiIcon name="clock" /> Horas totales</span>
          <strong className="kpi-value">{formatHoursAsHoursAndMinutes(job.metrics.workedHours)}</strong>
          <span className="kpi-sub">{job.workdays.length} {job.workdays.length === 1 ? 'jornada registrada' : 'jornadas registradas'}</span>
        </article>
        <article className="surface-card kpi-card">
          <span className="kpi-label"><UiIcon name="euro" /> Cobrado total</span>
          <strong className="kpi-value">{formatCurrency(job.metrics.concreteIncome)}</strong>
          <span className="kpi-sub">Ingresos concretos consolidados</span>
        </article>
        <article className="surface-card kpi-card kpi-card-highlight">
          <span className="kpi-label"><UiIcon name="bolt" /> Rendimiento por hora</span>
          <strong className="kpi-value">{job.metrics.hourlyYield !== null ? `${job.metrics.hourlyYield.toFixed(2).replace('.', ',')} €/h` : '—'}</strong>
          <span className="kpi-sub">Basado en cobros recibidos y horas cerradas</span>
        </article>
      </section>

      {hasAgreedAmounts && (
        <section className="job-agreement-summary" aria-label="Importes acordados o estimados">
          {estimateItems.map((item, index) => (
            <span className="job-agreement-item" key={item.label}>
              {index > 0 && <span className="agreement-separator" aria-hidden="true">·</span>}
              {item.label}: <strong>{item.value}</strong>
            </span>
          ))}
        </section>
      )}

      <div className="detail-two-col">
        <WorkdaysSection workdays={job.workdays} jobId={job.id} onAdd={() => setIsWorkdayModalOpen(true)} onUpdated={loadJob} />
        <PaymentsSection payments={job.payments} jobId={job.id} onAdd={() => setIsPaymentModalOpen(true)} onUpdated={loadJob} />
      </div>

      <section className="job-delete-zone" aria-label="Zona de eliminación">
        <p>Eliminar este trabajo también eliminará sus jornadas y cobros asociados.</p>
        <button type="button" className="button button-danger" onClick={() => setIsDeleteModalOpen(true)}>Eliminar trabajo</button>
      </section>

      <JobFormModal isOpen={isJobModalOpen} job={job} onClose={() => setIsJobModalOpen(false)} onSaved={refreshAfterJobSave} />
      <WorkdayFormModal isOpen={isWorkdayModalOpen} jobId={job.id} onClose={() => setIsWorkdayModalOpen(false)} onSaved={loadJob} />
      <PaymentFormModal isOpen={isPaymentModalOpen} jobId={job.id} onClose={() => setIsPaymentModalOpen(false)} onSaved={loadJob} />
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        title="Eliminar trabajo"
        message={`¿Querés eliminar «${job.title}»? También se borrarán sus jornadas y cobros asociados. Esta acción no se puede deshacer.`}
        isBusy={saving}
        onCancel={() => setIsDeleteModalOpen(false)}
        onConfirm={() => void handleDeleteJob()}
      />
    </>
  );
}
