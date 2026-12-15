import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getJobsService } from '../services/job.service';
import { JobFormModal } from './JobFormModal';
import { getCurrentUserRequest, logoutRequest } from '../services/user.service';
import type { JobItem, JobType } from '../types/rendimium.types';
import type { User } from '../types/auth.types';

interface MonthlySummaryBucket {
  key: string;
  label: string;
  workdaysCount: number;
  minutes: number;
  hours: number;
  concreteIncome: number;
  hourlyYield: number | null;
}

function toMonthKey(dateInput: string | null | undefined): string | null {
  if (!dateInput) return null;
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) return null;
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  if (!year || monthIndex < 0 || monthIndex > 11) return monthKey;
  const formatted = new Intl.DateTimeFormat('es-ES', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, monthIndex, 1));
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatHoursLabel(hours: number): string {
  return `${Number(hours.toFixed(2)).toString().replace('.', ',')} h`;
}

function formatCurrencyLabel(amount: number): string {
  return `${amount.toFixed(2).replace('.', ',')} €`;
}

function formatYieldLabel(hourlyYield: number | null): string {
  if (hourlyYield === null) return '—';
  return `${hourlyYield.toFixed(2).replace('.', ',')} €/h`;
}

function formatJobType(type: JobType): string {
  if (type === 'EVENT') return 'Evento';
  if (type === 'EMPLOYMENT') return 'Asalariado';
  if (type === 'SERVICE') return 'Servicio';
  return 'Proyecto';
}

function getJobTypeClass(type: JobType): string {
  return `job-type-${type.toLowerCase()}`;
}

interface DashboardPageProps {
  jobsOnly?: boolean;
}

export function DashboardPage({ jobsOnly = false }: DashboardPageProps) {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'COMPLETE'>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | JobType>('ALL');
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [showAllMonths, setShowAllMonths] = useState(false);
  const [monthsPerRow, setMonthsPerRow] = useState(() => {
    if (typeof window === 'undefined') return 4;
    if (window.innerWidth <= 440) return 1;
    if (window.innerWidth <= 980) return 2;
    return 4;
  });

  useEffect(() => {
    const updateMonthsPerRow = () => {
      setMonthsPerRow(window.innerWidth <= 440 ? 1 : window.innerWidth <= 980 ? 2 : 4);
    };
    window.addEventListener('resize', updateMonthsPerRow);
    return () => window.removeEventListener('resize', updateMonthsPerRow);
  }, []);

  async function loadDashboardData() {
    try {
      setError(null);
      const userData = await getCurrentUserRequest();
      setUser(userData);
    } catch {
      logoutRequest();
      navigate('/login');
      return;
    }

    try {
      const jobsData = await getJobsService();
      setJobs(jobsData);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      setError(`No se pudieron cargar los trabajos: ${message}. La sesión sigue activa.`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboardData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate]);

  const monthlySummary = useMemo<MonthlySummaryBucket[]>(() => {
    const buckets = new Map<string, MonthlySummaryBucket>();

    const ensureBucket = (key: string): MonthlySummaryBucket => {
      const existing = buckets.get(key);
      if (existing) return existing;
      const created: MonthlySummaryBucket = {
        key,
        label: formatMonthLabel(key),
        workdaysCount: 0,
        minutes: 0,
        hours: 0,
        concreteIncome: 0,
        hourlyYield: null,
      };
      buckets.set(key, created);
      return created;
    };

    for (const job of jobs) {
      for (const workday of job.workdays ?? []) {
        const key = toMonthKey(workday.workDate ?? workday.startTime);
        if (!key) continue;
        const bucket = ensureBucket(key);
        bucket.workdaysCount += 1;
        if (typeof workday.minutes === 'number' && workday.minutes > 0) {
          bucket.minutes += workday.minutes;
        }
      }

      for (const payment of job.payments ?? []) {
        if (payment.status !== 'PAID') continue;
        const amount = payment.amount === null || payment.amount === '' ? NaN : Number(payment.amount);
        if (!Number.isFinite(amount) || amount <= 0) continue;
        const key = toMonthKey(payment.paidAt ?? payment.dueDate ?? payment.createdAt);
        if (!key) continue;
        const bucket = ensureBucket(key);
        bucket.concreteIncome += amount;
      }
    }

    return Array.from(buckets.values())
      .sort((a, b) => b.key.localeCompare(a.key))
      .map((bucket) => {
        const hours = Number((bucket.minutes / 60).toFixed(2));
        const concreteIncome = Number(bucket.concreteIncome.toFixed(2));
        const hourlyYield =
          hours > 0 && concreteIncome > 0
            ? Number((concreteIncome / hours).toFixed(2))
            : null;
        return {
          ...bucket,
          hours,
          concreteIncome,
          hourlyYield,
        };
      });
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return jobs.filter((job) => {
      const isComplete = job.status === 'COMPLETED';
      if (statusFilter === 'PENDING' && isComplete) {
        return false;
      }
      if (statusFilter === 'COMPLETE' && !isComplete) {
        return false;
      }

      if (typeFilter !== 'ALL' && job.type !== typeFilter) return false;

      if (normalizedSearch) {
        const titleMatch = job.title.toLowerCase().includes(normalizedSearch);
        const clientMatch = (job.clientName ?? '').toLowerCase().includes(normalizedSearch);
        if (!titleMatch && !clientMatch) {
          return false;
        }
      }

      return true;
    });
  }, [jobs, searchQuery, statusFilter, typeFilter]);

  async function handleQuickAddSuccess(createdJob?: JobItem) {
    try {
      setError(null);
      const updatedJobs = await getJobsService();
      setJobs(updatedJobs);
      if (createdJob) {
        const createdItem = updatedJobs.find((job) => job.id === createdJob.id);
        navigate(createdItem?.detailPath ?? createdJob.detailPath);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron actualizar los trabajos');
    }
  }

  if (loading) {
    return (
      <div className="surface-card loading-state" role="status">
        {jobsOnly ? 'Cargando trabajos…' : 'Cargando tu panel…'}
      </div>
    );
  }

  return (
    <>
      {!jobsOnly && (
        <>
          <section className="welcome-panel" aria-labelledby="dashboard-welcome-title">
            <div className="welcome-content">
              <p className="page-eyebrow">Tu espacio de trabajo</p>
              <h2 className="page-title" id="dashboard-welcome-title">
                Hola, {user?.name || 'Usuario'}
              </h2>
              <p className="page-description">
                Bienvenido a Rendimium. Desde aquí podrás organizar tu actividad y consultar su rendimiento.
              </p>
            </div>
          </section>

          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}

          <section className="surface-card section-card" aria-label="Resumen por mes">
            <div className="section-heading">
              <div>
                <h3 className="section-title">Resumen por mes</h3>
                <p className="section-caption">
                  {monthlySummary.length === 1
                    ? '1 mes con actividad'
                    : `${monthlySummary.length} meses con actividad`}
                </p>
              </div>
            </div>

            {monthlySummary.length === 0 ? (
              <p className="section-caption">
                Todavía no hay jornadas o cobros concretos asignados a un mes.
              </p>
            ) : (
              <>
                <div className="month-summary-grid">
                  {(showAllMonths ? monthlySummary : monthlySummary.slice(0, monthsPerRow)).map((month) => (
                    <article key={month.key} className="month-summary-card">
                      <div className="month-summary-header">
                        <strong>{month.label}</strong>
                        <span className="month-workdays-pill">
                          {month.workdaysCount}{' '}
                          {month.workdaysCount === 1 ? 'jornada' : 'jornadas'}
                        </span>
                      </div>

                      <div className="month-summary-primary">
                        <div>
                          <span>Horas</span>
                          <strong>{formatHoursLabel(month.hours)}</strong>
                        </div>
                        <div>
                          <span>Ingresos</span>
                          <strong>{formatCurrencyLabel(month.concreteIncome)}</strong>
                        </div>
                      </div>

                      <div className="month-summary-yield">
                        <span>Rendimiento</span>
                        <strong>{formatYieldLabel(month.hourlyYield)}</strong>
                      </div>
                    </article>
                  ))}
                </div>
                {monthlySummary.length > monthsPerRow && (
                  <button
                    type="button"
                    className="month-summary-more"
                    onClick={() => setShowAllMonths((showing) => !showing)}
                  >
                    {showAllMonths ? 'Mostrar menos' : 'Mostrar más'}
                    <span aria-hidden="true">{showAllMonths ? '⌃' : '⌄'}</span>
                  </button>
                )}
              </>
            )}
          </section>
        </>
      )}

      {jobsOnly && error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}

      <section id="trabajos" className="surface-card section-card jobs-section" aria-label="Trabajos">
        <div className="jobs-section-heading">
          <div>
            <h2 className="section-title">Trabajos</h2>
            <p className="section-caption">
              {filteredJobs.length}{' '}
              {filteredJobs.length === 1 ? 'trabajo registrado' : 'trabajos registrados'}
            </p>
          </div>
          <button
            type="button"
            className="button button-primary"
            onClick={() => setIsQuickAddOpen(true)}
          >
            + Añadir trabajo
          </button>
        </div>

        <div className="jobs-toolbar-filters">
          <label className="jobs-filter jobs-type-filter">
            <span>Tipo:</span>
            <select
              className="input-control"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'ALL' | JobType)}
              aria-label="Filtrar por tipo"
            >
              <option value="ALL">Todos</option>
              <option value="EMPLOYMENT">Asalariados</option>
              <option value="PROJECT">Proyectos</option>
              <option value="EVENT">Eventos</option>
              <option value="SERVICE">Servicios</option>
            </select>
          </label>
          <label className="jobs-filter jobs-status-filter">
            <span>Estado:</span>
            <select
              className="input-control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'PENDING' | 'COMPLETE')}
              aria-label="Filtrar por estado"
            >
              <option value="ALL">Todos</option>
              <option value="PENDING">Pendiente</option>
              <option value="COMPLETE">Completo</option>
            </select>
          </label>
          <input
            type="search"
            className="input-control jobs-search"
            placeholder="Buscar por nombre..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Buscar trabajos por nombre"
          />
        </div>

        {filteredJobs.length === 0 ? (
          <p className="section-caption jobs-empty">
            No hay trabajos que coincidan con el filtro actual.
          </p>
        ) : (
          <div className="jobs-card-list">
            {filteredJobs.map((job) => (
              <article
                key={job.id}
                className="job-overview-card"
                role="link"
                tabIndex={0}
                aria-label={`Abrir trabajo ${job.title}`}
                onClick={() => navigate(job.detailPath)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    navigate(job.detailPath);
                  }
                }}
              >
                <div className="job-overview-main">
                  <div className="job-overview-title">
                    <strong>{job.title}</strong>
                    <span>{job.clientName || 'Sin cliente'}</span>
                  </div>
                  <span className={`job-type-pill ${getJobTypeClass(job.type)}`}>{formatJobType(job.type)}</span>
                  <span className={`status-badge ${job.status === 'COMPLETED' ? 'status-complete' : 'status-pending'}`}>
                    {job.status === 'COMPLETED' ? 'Completo' : 'Pendiente'}
                  </span>
                  <div className="job-overview-metric">
                    <span>Horas</span>
                    <strong>{formatHoursLabel(job.metrics.workedHours)}</strong>
                  </div>
                  <div className="job-overview-metric">
                    <span>Ingresos</span>
                    <strong>{job.metrics.concreteIncome > 0 ? formatCurrencyLabel(job.metrics.concreteIncome) : '—'}</strong>
                  </div>
                </div>
                <div className="job-card-yield">
                  <span>Rendimiento</span>
                  <strong>{formatYieldLabel(job.metrics.hourlyYield)}</strong>
                  <span className="jobs-row-arrow" aria-hidden="true">›</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <JobFormModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        onSaved={handleQuickAddSuccess}
      />
    </>
  );
}
