// Acceso exclusivo a la tabla Job mediante Prisma v8 (db.orm).

import { db } from "../prisma/db";

export interface CreateJobData {
  userId: string;
  title: string;
  type?: "EVENT" | "PROJECT" | "EMPLOYMENT" | "SERVICE";
  clientName?: string | null;
  hourlyRate?: string | number | null;
  expectedIncome?: string | number | null;
  status?: "ACTIVE" | "PAUSED" | "COMPLETED" | "ARCHIVED";
  hasPendingData?: boolean;
  notes?: string | null;
}

export interface UpdateJobData {
  title?: string;
  type?: "EVENT" | "PROJECT" | "EMPLOYMENT" | "SERVICE";
  clientName?: string | null;
  hourlyRate?: string | number | null;
  expectedIncome?: string | number | null;
  status?: "ACTIVE" | "PAUSED" | "COMPLETED" | "ARCHIVED";
  hasPendingData?: boolean;
  notes?: string | null;
}

// Convierte importes numéricos a string para campos Decimal del contrato Prisma 8
function normalizeDecimalField(value: string | number | null | undefined): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  return String(value);
}

// Lista únicamente las filas Job del usuario sin cargar relaciones hijas
export async function findJobsByUserId(userId: string) {
  return db.orm.public.Job.where({ userId }).all();
}

// Obtiene todos los trabajos del usuario con jornadas y cobros en 3 consultas agrupadas
export async function findJobsWithRelationsByUserId(userId: string) {
  const [jobs, workdays, payments] = await Promise.all([
    db.orm.public.Job.where({ userId }).all(),
    db.orm.public.Workday.where({ userId }).all(),
    db.orm.public.Payment.where({ userId }).all(),
  ]);

  const workdaysByJobId = new Map<string, typeof workdays>();
  for (const workday of workdays) {
    const list = workdaysByJobId.get(workday.jobId);
    if (list) {
      list.push(workday);
    } else {
      workdaysByJobId.set(workday.jobId, [workday]);
    }
  }

  const paymentsByJobId = new Map<string, typeof payments>();
  for (const payment of payments) {
    const list = paymentsByJobId.get(payment.jobId);
    if (list) {
      list.push(payment);
    } else {
      paymentsByJobId.set(payment.jobId, [payment]);
    }
  }

  return jobs.map((job) => ({
    ...job,
    workdays: workdaysByJobId.get(job.id) ?? [],
    payments: paymentsByJobId.get(job.id) ?? [],
  }));
}

// Obtiene un trabajo por ID y userId incluyendo sus jornadas y cobros
export async function findJobByIdAndUserId(id: string, userId: string) {
  const job = await db.orm.public.Job.where({ id, userId }).first();
  if (!job) {
    return null;
  }

  const [workdays, payments] = await Promise.all([
    db.orm.public.Workday.where({ jobId: job.id, userId }).all(),
    db.orm.public.Payment.where({ jobId: job.id, userId }).all(),
  ]);

  return {
    ...job,
    workdays,
    payments,
  };
}

// Crea un nuevo trabajo
export async function createJobRecord(data: CreateJobData) {
  const created = await db.orm.public.Job.create({
    userId: data.userId,
    title: data.title,
    type: data.type ?? "PROJECT",
    clientName: data.clientName ?? null,
    hourlyRate: normalizeDecimalField(data.hourlyRate) ?? null,
    expectedIncome: normalizeDecimalField(data.expectedIncome) ?? null,
    status: data.status ?? "ACTIVE",
    hasPendingData: data.hasPendingData ?? false,
    notes: data.notes ?? null,
  });

  return {
    ...created,
    workdays: [],
    payments: [],
  };
}

// Actualiza un trabajo existente del usuario
export async function updateJobRecord(id: string, userId: string, data: UpdateJobData) {
  const existing = await db.orm.public.Job.where({ id, userId }).first();
  if (!existing) {
    return null;
  }

  const payload: Record<string, unknown> = {};
  if (data.title !== undefined) payload.title = data.title;
  if (data.type !== undefined) payload.type = data.type;
  if (data.clientName !== undefined) payload.clientName = data.clientName;
  if (data.hourlyRate !== undefined) payload.hourlyRate = normalizeDecimalField(data.hourlyRate);
  if (data.expectedIncome !== undefined) {
    payload.expectedIncome = normalizeDecimalField(data.expectedIncome);
  }
  if (data.status !== undefined) payload.status = data.status;
  if (data.hasPendingData !== undefined) payload.hasPendingData = data.hasPendingData;
  if (data.notes !== undefined) payload.notes = data.notes;

  await db.orm.public.Job.where({ id, userId }).update(payload);
  return findJobByIdAndUserId(id, userId);
}

// Actualiza únicamente el indicador hasPendingData de un trabajo
export async function setJobPendingDataFlag(id: string, hasPendingData: boolean) {
  await db.orm.public.Job.where({ id }).update({ hasPendingData });
}

// Elimina un trabajo del usuario
export async function deleteJobRecord(id: string, userId: string) {
  const existing = await db.orm.public.Job.where({ id, userId }).first();
  if (!existing) {
    return false;
  }

  await db.orm.public.Job.where({ id, userId }).delete();
  return true;
}
