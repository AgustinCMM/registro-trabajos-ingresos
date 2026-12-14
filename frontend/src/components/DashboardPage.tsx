import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getJobsService } from '../services/job.service';
import { QuickAddModal } from './QuickAddModal';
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
  if (type === 'EMPLOYMENT') return 'Empleo';
  return 'Proyecto';
}

function formatBillingType(job: JobItem): string {
  if (job.hourlyRate !== null && Number(job.hourlyRate) > 0) return 'Por horas';
  if (job.expectedIncome !== null && Number(job.expectedIncome) > 0) return 'Precio cerrado';
  return 'Por definir';
}

export function DashboardPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState<User | null>(null);
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'COMPLETE'>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | JobType>('ALL');
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);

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

  useEffect(() => {
    if (location.hash !== '#trabajos' || loading) return;
    document.getElementById('trabajos')?.scrollIntoView({ behavior: 'smooth' });
  }, [location.hash, loading]);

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
    if (createdJob) {
      navigate(`/jobs/${createdJob.id}`);
      return;
    }
    try {
      setError(null);
      const updatedJobs = await getJobsService();
      setJobs(updatedJobs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron actualizar los trabajos');
    }
  }

  if (loading) {
    return (
      <div className="surface-card loading-state" role="status">
        Cargando tu panel…
      </div>
    );
  }

  return (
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
          <div className="month-summary-grid">
            {monthlySummary.map((month) => {
              return (
                <article
                  key={month.key}
                  className="month-summary-card"
                >
                  <div className="month-summary-header">
                    <strong>{month.label}</strong>
                    <span className="month-workdays-pill">
                      {month.workdaysCount}{' '}
                      {month.workdaysCount === 1 ? 'jornada' : 'jornadas'}
                    </span>
                  </div>

                  <dl className="month-summary-metrics">
                    <div>
                      <dt>Horas</dt>
                      <dd>{formatHoursLabel(month.hours)}</dd>
                    </div>
                    <div>
                      <dt>Ingresos</dt>
                      <dd>{formatCurrencyLabel(month.concreteIncome)}</dd>
                    </div>
                    <div>
                      <dt>Rendimiento</dt>
                      <dd className="month-yield-value">
                        {formatYieldLabel(month.hourlyYield)}
                      </dd>
                    </div>
                  </dl>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section id="trabajos" className="surface-card section-card" aria-label="Trabajos">
        <div className="section-heading">
          <div>
            <h3 className="section-title">Trabajos</h3>
            <p className="section-caption">
              {filteredJobs.length}{' '}
              {filteredJobs.length === 1
                ? 'trabajo registrado'
                : 'trabajos registrados'}
            </p>
          </div>

          <div className="jobs-toolbar-filters">
            <label className="jobs-filter">
              <span>Tipo</span>
              <select
                className="input-control"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'ALL' | JobType)}
                aria-label="Filtrar por tipo"
              >
                <option value="ALL">Todos</option>
                <option value="EVENT">Eventos</option>
                <option value="PROJECT">Proyectos</option>
                <option value="EMPLOYMENT">Empleos</option>
              </select>
            </label>
            <label className="jobs-filter">
              <span>Estado</span>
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
              className="input-control"
              placeholder="Buscar por nombre..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Buscar trabajos"
            />
            <button
              type="button"
              className="button button-primary"
              onClick={() => setIsQuickAddOpen(true)}
            >
              + Añadir trabajo
            </button>
          </div>
        </div>

        {filteredJobs.length === 0 ? (
          <p className="section-caption">
            No hay trabajos que coincidan con el filtro actual.
          </p>
        ) : (
          <div className="table-responsive">
            <table className="jobs-table">
              <thead>
                <tr>
                  <th>Trabajo</th>
                  <th>Tipo</th>
                  <th>Cobro</th>
                  <th>Estado</th>
                  <th>Horas</th>
                  <th>Ingresos</th>
                  <th>Rendimiento por hora</th>
                </tr>
              </thead>
              <tbody>
                {filteredJobs.map((job) => (
                  <tr key={job.id}>
                    <td>
                      <Link className="job-row-link" to={`/jobs/${job.id}`}>
                        {job.title}
                      </Link>
                      <span className="job-row-client">{job.clientName || 'Sin cliente'}</span>
                    </td>
                    <td>{formatJobType(job.type)}</td>
                    <td>{formatBillingType(job)}</td>
                    <td>
                      <span
                        className={`status-badge ${
                          job.status === 'COMPLETED' ? 'status-complete' : 'status-pending'
                        }`}
                      >
                        {job.status === 'COMPLETED' ? 'Completo' : 'Pendiente'}
                      </span>
                    </td>
                    <td>{formatHoursLabel(job.metrics.workedHours)}</td>
                    <td>
                      {job.metrics.concreteIncome > 0
                        ? formatCurrencyLabel(job.metrics.concreteIncome)
                        : '—'}
                    </td>
                    <td>{formatYieldLabel(job.metrics.hourlyYield)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <QuickAddModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        jobs={jobs}
        defaultTab="job"
        onSuccess={handleQuickAddSuccess}
      />
    </>
  );
}
