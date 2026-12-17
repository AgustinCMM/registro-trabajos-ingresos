import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getJobsService } from '../services/job.service';
import { JobFormModal } from './JobFormModal';
import { useCurrentUser } from '../context/currentUserContext';
import type { JobItem, JobType } from '../types/rendimium.types';
import { formatHoursAsHoursAndMinutes } from '../utils/time.util';
import { UiIcon } from './UiIcon';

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
  return formatHoursAsHoursAndMinutes(hours);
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

type JobSortField =
  | 'clientName'
  | 'status'
  | 'date'
  | 'createdAt'
  | 'hours'
  | 'income'
  | 'title'
  | 'yield'
  | 'type';

type SortDirection = 'desc' | 'asc';

export function DashboardPage({ jobsOnly = false }: DashboardPageProps) {
  const navigate = useNavigate();
  const { currentUser: user } = useCurrentUser();
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'COMPLETE'>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | JobType>('ALL');
  const [sortField, setSortField] = useState<JobSortField>('date');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [showAllMonths, setShowAllMonths] = useState(false);
  const [showAllJobs, setShowAllJobs] = useState(false);
  const monthGridRef = useRef<HTMLDivElement>(null);
  const [monthsPerRow, setMonthsPerRow] = useState(1);
  const [jobsVisibleByDefault, setJobsVisibleByDefault] = useState(() => {
    if (typeof window === 'undefined') return 5;
    if (window.innerWidth <= 440) return 3;
    if (window.innerWidth <= 980) return 4;
    return 5;
  });

  useEffect(() => {
    const updateJobsVisibleByDefault = () => {
      setJobsVisibleByDefault(window.innerWidth <= 440 ? 3 : window.innerWidth <= 980 ? 4 : 5);
    };
    window.addEventListener('resize', updateJobsVisibleByDefault);
    return () => window.removeEventListener('resize', updateJobsVisibleByDefault);
  }, []);

  useEffect(() => {
    const monthGrid = monthGridRef.current;
    if (!monthGrid) return;

    const updateMonthsPerRow = () => {
      const cardMinWidth = 220;
      const columnGap = 12;
      const columns = Math.max(1, Math.min(4, Math.floor((monthGrid.clientWidth + columnGap) / (cardMinWidth + columnGap))));
      setMonthsPerRow(columns);
    };

    const observer = new ResizeObserver(updateMonthsPerRow);
    observer.observe(monthGrid);
    updateMonthsPerRow();
    return () => observer.disconnect();
  }, [jobs.length, jobsOnly]);

  useEffect(() => {
    let isMounted = true;

    getJobsService()
      .then((jobsData) => {
        if (!isMounted) return;
        setError(null);
        setJobs(jobsData);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        const message = err instanceof Error ? err.message : 'Error desconocido';
        setError(`No se pudieron cargar los trabajos: ${message}. La sesión sigue activa.`);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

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

    const filtered = jobs.filter((job) => {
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

    const factor = sortDirection === 'asc' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      if (sortField === 'date') {
        const aTs = new Date(a.sortAnchorDate).getTime() || 0;
        const bTs = new Date(b.sortAnchorDate).getTime() || 0;
        return (aTs - bTs) * factor;
      }
      if (sortField === 'createdAt') {
        const aTs = new Date(a.createdAt).getTime() || 0;
        const bTs = new Date(b.createdAt).getTime() || 0;
        return (aTs - bTs) * factor;
      }
      if (sortField === 'title') {
        return a.title.localeCompare(b.title, 'es', { sensitivity: 'base' }) * factor;
      }
      if (sortField === 'clientName') {
        const aClient = a.clientName?.trim() ?? '';
        const bClient = b.clientName?.trim() ?? '';
        if (!aClient && !bClient) return 0;
        if (!aClient) return 1;
        if (!bClient) return -1;
        return aClient.localeCompare(bClient, 'es', { sensitivity: 'base' }) * factor;
      }
      if (sortField === 'type') {
        return formatJobType(a.type).localeCompare(formatJobType(b.type), 'es', { sensitivity: 'base' }) * factor;
      }
      if (sortField === 'status') {
        const aLabel = a.status === 'COMPLETED' ? 'Completo' : 'Pendiente';
        const bLabel = b.status === 'COMPLETED' ? 'Completo' : 'Pendiente';
        return aLabel.localeCompare(bLabel, 'es', { sensitivity: 'base' }) * factor;
      }
      if (sortField === 'hours') {
        return (a.metrics.workedMinutes - b.metrics.workedMinutes) * factor;
      }
      if (sortField === 'income') {
        return (a.metrics.concreteIncome - b.metrics.concreteIncome) * factor;
      }

      const aYield = a.metrics.hourlyYield;
      const bYield = b.metrics.hourlyYield;
      if (aYield === null && bYield === null) return 0;
      if (aYield === null) return 1;
      if (bYield === null) return -1;
      return (aYield - bYield) * factor;
    });
  }, [jobs, searchQuery, statusFilter, typeFilter, sortField, sortDirection]);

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
                <div
                  ref={monthGridRef}
                  className="month-summary-grid"
                  style={{ gridTemplateColumns: `repeat(${monthsPerRow}, minmax(0, 1fr))` }}
                >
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
                    <svg className={`expand-chevron${showAllMonths ? ' is-expanded' : ''}`} xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m6 9 6 6 6-6" />
                    </svg>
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
            <span><UiIcon name="filter" /> Tipo:</span>
            <select
              className="input-control"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'ALL' | JobType)}
              aria-label="Filtrar por tipo"
            >
              <option value="ALL">Todos</option>
              <option value="EMPLOYMENT">Asalariados</option>
              <option value="EVENT">Eventos</option>
              <option value="PROJECT">Proyectos</option>
              <option value="SERVICE">Servicios</option>
            </select>
            <UiIcon className="jobs-filter-chevron" name="chevronDown" />
          </label>
          <label className="jobs-filter jobs-status-filter">
            <span><UiIcon name="filter" /> Estado:</span>
            <select
              className="input-control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'PENDING' | 'COMPLETE')}
              aria-label="Filtrar por estado"
            >
              <option value="ALL">Todos</option>
              <option value="COMPLETE">Completo</option>
              <option value="PENDING">Pendiente</option>
            </select>
            <UiIcon className="jobs-filter-chevron" name="chevronDown" />
          </label>
          <label className="jobs-search-field">
            <UiIcon name="search" />
            <input
              type="search"
              className="input-control jobs-search"
              placeholder="Buscar por nombre..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Buscar trabajos por nombre"
            />
          </label>
          <div className="jobs-sort-group">
            <label className="jobs-filter jobs-sort-filter">
              <span><UiIcon name="arrowUpDown" /> Ordenar:</span>
              <select
                className="input-control"
                value={sortField}
                onChange={(e) => setSortField(e.target.value as JobSortField)}
                aria-label="Ordenar trabajos por"
              >
                <option value="clientName">Cliente</option>
                <option value="status">Estado</option>
                <option value="date">Fecha</option>
                <option value="createdAt">Fecha de creación</option>
                <option value="hours">Horas</option>
                <option value="income">Ingresos</option>
                <option value="title">Nombre</option>
                <option value="yield">Rendimiento</option>
                <option value="type">Tipo</option>
              </select>
              <UiIcon className="jobs-filter-chevron" name="chevronDown" />
            </label>
            <button
              type="button"
              className="jobs-sort-direction-button"
              onClick={() => setSortDirection((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
              aria-label={sortDirection === 'desc' ? 'Orden descendente, cambiar a ascendente' : 'Orden ascendente, cambiar a descendente'}
              title={sortDirection === 'desc' ? 'Orden descendente (clic para ascendente)' : 'Orden ascendente (clic para descendente)'}
            >
              <UiIcon name="arrowDown" className={`sort-direction-icon${sortDirection === 'asc' ? ' is-ascending' : ''}`} />
            </button>
          </div>
        </div>

        {filteredJobs.length === 0 ? (
          <p className="section-caption jobs-empty">
            No hay trabajos que coincidan con el filtro actual.
          </p>
        ) : (
          <div className="jobs-card-list">
            {(jobsOnly || showAllJobs ? filteredJobs : filteredJobs.slice(0, jobsVisibleByDefault)).map((job) => (
              <article
                key={job.id}
                className="job-overview-card"
                data-job-type={job.type.toLowerCase()}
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
                  <span className="jobs-row-arrow"><UiIcon name="chevronRight" /></span>
                </div>
              </article>
            ))}
          </div>
        )}
        {!jobsOnly && filteredJobs.length > jobsVisibleByDefault && (
          <button type="button" className="month-summary-more jobs-show-more" onClick={() => setShowAllJobs((showing) => !showing)}>
            {showAllJobs ? 'Mostrar menos' : 'Mostrar más'}
            <svg className={`expand-chevron${showAllJobs ? ' is-expanded' : ''}`} xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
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
