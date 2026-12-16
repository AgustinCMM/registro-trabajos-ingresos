// Reglas de negocio de Trabajos:
// - Cálculo automático de métricas principales (concretas) y secundarias (estimadas).
// - Ordenación del más actual al más antiguo según la jornada más antigua del trabajo.
// - Sincronización de hasPendingData con jornadas y cobros incompletos.

import * as jobModel from "../models/job.model";
import {
  calculatePrimaryMetrics,
  calculateSecondaryMetrics,
  getJobSortTimestamp,
  isPaymentIncomplete,
  isWorkdayIncomplete,
  sortJobsNewestFirst,
  toSafeNumber,
  type JobMetricInput,
  type PaymentMetricInput,
  type WorkdayMetricInput,
} from "../utils/metrics.util";

const VALID_JOB_TYPES = ["EVENT", "PROJECT", "EMPLOYMENT", "SERVICE"] as const;
const VALID_JOB_STATUSES = ["ACTIVE", "PAUSED", "COMPLETED", "ARCHIVED"] as const;

export interface CreateJobInput {
  title: string;
  type?: "EVENT" | "PROJECT" | "EMPLOYMENT" | "SERVICE";
  clientName?: string | null;
  hourlyRate?: number | null;
  expectedIncome?: number | null;
  status?: "ACTIVE" | "PAUSED" | "COMPLETED" | "ARCHIVED";
  notes?: string | null;
}

export interface UpdateJobInput {
  title?: string;
  type?: "EVENT" | "PROJECT" | "EMPLOYMENT" | "SERVICE";
  clientName?: string | null;
  hourlyRate?: number | null;
  expectedIncome?: number | null;
  status?: "ACTIVE" | "PAUSED" | "COMPLETED" | "ARCHIVED";
  notes?: string | null;
}

function slugifyJobTitle(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "trabajo";
}

function getJobDetailSlugs(jobs: JobMetricInput[]): Map<string, string> {
  const counts = new Map<string, number>();
  for (const job of jobs) {
    const base = slugifyJobTitle(job.title ?? "");
    counts.set(base, (counts.get(base) ?? 0) + 1);
  }
  const slugs = new Map<string, string>();
  for (const job of jobs) {
    const base = slugifyJobTitle(job.title ?? "");
    const slug = (counts.get(base) ?? 0) > 1 ? `${base}-${job.id.slice(0, 8)}` : base;
    slugs.set(job.id, slug);
  }
  return slugs;
}

// Formatea un trabajo para el panel y el detalle completo.
function formatJobPayload(job: JobMetricInput, detailSlug = job.id) {
  const workdays: WorkdayMetricInput[] = job.workdays ?? [];
  const payments: PaymentMetricInput[] = job.payments ?? [];

  const primaryMetrics = calculatePrimaryMetrics(workdays, payments);
  const secondaryMetrics = calculateSecondaryMetrics(job, workdays, payments, primaryMetrics);

  const hasIncompleteWorkday = workdays.some((w: WorkdayMetricInput) =>
    w.isIncomplete !== undefined ? Boolean(w.isIncomplete) : isWorkdayIncomplete(w)
  );
  const hasIncompletePayment = payments.some((p: PaymentMetricInput) =>
    p.isIncomplete !== undefined ? Boolean(p.isIncomplete) : isPaymentIncomplete(p.amount)
  );

  const hasPendingData = hasIncompleteWorkday || hasIncompletePayment;
  const sortAnchorDate = new Date(getJobSortTimestamp(job)).toISOString();

  return {
    id: job.id,
    userId: job.userId,
    title: job.title,
    type: job.type ?? "PROJECT",
    clientName: job.clientName ?? null,
    hourlyRate: job.hourlyRate ?? null,
    expectedIncome: job.expectedIncome ?? null,
    status: job.status ?? "ACTIVE",
    notes: job.notes ?? null,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    workdays,
    payments,
    hasPendingData,
    sortAnchorDate,
    detailPath: `/jobs/${encodeURIComponent(detailSlug)}`,
    metrics: primaryMetrics,
    secondaryMetrics,
  };
}

// Recalcula y persiste hasPendingData en Job a partir de sus jornadas y cobros actuales
export async function syncJobPendingData(jobId: string, userId: string): Promise<boolean> {
  const job = await jobModel.findJobByIdAndUserId(jobId, userId);
  if (!job) {
    return false;
  }

  const hasIncompleteWorkday = job.workdays.some((w: WorkdayMetricInput) =>
    w.isIncomplete !== undefined ? Boolean(w.isIncomplete) : isWorkdayIncomplete(w)
  );
  const hasIncompletePayment = job.payments.some((p: PaymentMetricInput) =>
    p.isIncomplete !== undefined ? Boolean(p.isIncomplete) : isPaymentIncomplete(p.amount)
  );

  const hasPendingData = hasIncompleteWorkday || hasIncompletePayment;
  await jobModel.setJobPendingDataFlag(jobId, hasPendingData);

  return hasPendingData;
}

// Lista trabajos del usuario ordenados del más actual al más antiguo según la jornada más antigua
export async function listJobsForDashboardService(userId: string) {
  try {
    const rawJobs = await jobModel.findJobsWithRelationsByUserId(userId);
    const sorted = sortJobsNewestFirst(rawJobs);
    const slugs = getJobDetailSlugs(rawJobs);
    const items = sorted.map((job) => formatJobPayload(job, slugs.get(job.id)));

    return {
      status: 200,
      jobs: items,
    };
  } catch (err) {
    console.error("Error en listJobsForDashboardService:", err);
    return { status: 500, message: "Error al obtener los trabajos" };
  }
}

// Obtiene el detalle completo de un trabajo para la vista de edición/gestión
export async function getJobDetailService(identifier: string, userId: string) {
  try {
    const allJobs = await jobModel.findJobsByUserId(userId);
    const slugs = getJobDetailSlugs(allJobs);

    const directJob = await jobModel.findJobByIdAndUserId(identifier, userId);
    if (directJob) {
      return {
        status: 200,
        job: formatJobPayload(directJob, slugs.get(directJob.id)),
      };
    }

    const matchedBySlug = allJobs.find((candidate) => slugs.get(candidate.id) === identifier);
    if (!matchedBySlug) {
      return { status: 404, message: "Trabajo no encontrado" };
    }

    const jobWithRelations = await jobModel.findJobByIdAndUserId(matchedBySlug.id, userId);
    if (!jobWithRelations) {
      return { status: 404, message: "Trabajo no encontrado" };
    }

    return {
      status: 200,
      job: formatJobPayload(jobWithRelations, slugs.get(jobWithRelations.id)),
    };
  } catch (err) {
    console.error("Error en getJobDetailService:", err);
    return { status: 500, message: "Error al obtener el detalle del trabajo" };
  }
}

// Crea un trabajo (permite crearlo solo con título si aún no hay días/horarios/cobros confirmados)
export async function createJobService(userId: string, input: CreateJobInput) {
  if (!input.title || typeof input.title !== "string" || !input.title.trim()) {
    return { status: 400, message: "El título del trabajo es obligatorio" };
  }

  if (
    input.type !== undefined &&
    !VALID_JOB_TYPES.includes(input.type)
  ) {
    return { status: 400, message: "El tipo de trabajo no es válido" };
  }

  if (
    input.status !== undefined &&
    !VALID_JOB_STATUSES.includes(input.status)
  ) {
    return { status: 400, message: "El estado del trabajo no es válido" };
  }

  const hourlyRate =
    input.hourlyRate !== undefined ? toSafeNumber(input.hourlyRate) : null;
  const expectedIncome =
    input.expectedIncome !== undefined ? toSafeNumber(input.expectedIncome) : null;

  if (
    input.hourlyRate !== undefined &&
    input.hourlyRate !== null &&
    (hourlyRate === null || hourlyRate < 0)
  ) {
    return { status: 400, message: "La tarifa horaria no es válida" };
  }

  if (
    input.expectedIncome !== undefined &&
    input.expectedIncome !== null &&
    (expectedIncome === null || expectedIncome < 0)
  ) {
    return { status: 400, message: "El ingreso esperado no es válido" };
  }

  try {
    const created = await jobModel.createJobRecord({
      userId,
      title: input.title.trim(),
      type: input.type ?? "PROJECT",
      clientName: input.clientName?.trim() || null,
      hourlyRate,
      expectedIncome,
      status: input.status ?? "ACTIVE",
      hasPendingData: false,
      notes: input.notes?.trim() || null,
    });

    const allJobs = await jobModel.findJobsByUserId(userId);
    const slug = getJobDetailSlugs(allJobs).get(created.id);

    return {
      status: 201,
      job: formatJobPayload(created, slug),
    };
  } catch (err) {
    console.error("Error en createJobService:", err);
    return { status: 500, message: "Error al crear el trabajo" };
  }
}

// Actualiza un trabajo del usuario
export async function updateJobService(jobId: string, userId: string, input: UpdateJobInput) {
  if (input.title !== undefined && (!input.title || !input.title.trim())) {
    return { status: 400, message: "El título del trabajo no puede estar vacío" };
  }

  const dataToUpdate: jobModel.UpdateJobData = {};

  if (input.title !== undefined) {
    dataToUpdate.title = input.title.trim();
  }
  if (input.type !== undefined) {
    if (!VALID_JOB_TYPES.includes(input.type)) {
      return { status: 400, message: "El tipo de trabajo no es válido" };
    }
    dataToUpdate.type = input.type;
  }
  if (input.clientName !== undefined) {
    dataToUpdate.clientName = input.clientName ? input.clientName.trim() : null;
  }
  if (input.hourlyRate !== undefined) {
    const parsedRate = toSafeNumber(input.hourlyRate);
    if (input.hourlyRate !== null && (parsedRate === null || parsedRate < 0)) {
      return { status: 400, message: "La tarifa horaria no es válida" };
    }
    dataToUpdate.hourlyRate = parsedRate;
  }
  if (input.expectedIncome !== undefined) {
    const parsedExpected = toSafeNumber(input.expectedIncome);
    if (input.expectedIncome !== null && (parsedExpected === null || parsedExpected < 0)) {
      return { status: 400, message: "El ingreso esperado no es válido" };
    }
    dataToUpdate.expectedIncome = parsedExpected;
  }
  if (input.status !== undefined) {
    if (!VALID_JOB_STATUSES.includes(input.status)) {
      return { status: 400, message: "El estado del trabajo no es válido" };
    }
    dataToUpdate.status = input.status;
  }
  if (input.notes !== undefined) {
    dataToUpdate.notes = input.notes ? input.notes.trim() : null;
  }

  try {
    const updated = await jobModel.updateJobRecord(jobId, userId, dataToUpdate);
    if (!updated) {
      return { status: 404, message: "Trabajo no encontrado" };
    }

    await syncJobPendingData(jobId, userId);
    const [refreshed, allJobs] = await Promise.all([
      jobModel.findJobByIdAndUserId(jobId, userId),
      jobModel.findJobsByUserId(userId),
    ]);
    const slug = getJobDetailSlugs(allJobs).get(jobId);

    return {
      status: 200,
      job: refreshed ? formatJobPayload(refreshed, slug) : formatJobPayload(updated, slug),
    };
  } catch (err) {
    console.error("Error en updateJobService:", err);
    return { status: 500, message: "Error al actualizar el trabajo" };
  }
}

// Elimina un trabajo del usuario
export async function deleteJobService(jobId: string, userId: string) {
  try {
    const deleted = await jobModel.deleteJobRecord(jobId, userId);
    if (!deleted) {
      return { status: 404, message: "Trabajo no encontrado" };
    }

    return {
      status: 200,
      message: "Trabajo eliminado correctamente",
    };
  } catch (err) {
    console.error("Error en deleteJobService:", err);
    return { status: 500, message: "Error al eliminar el trabajo" };
  }
}
