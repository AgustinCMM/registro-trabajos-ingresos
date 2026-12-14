// Acceso exclusivo a la tabla Workday mediante Prisma v8 (db.orm).

import { db } from "../prisma/db";

export interface CreateWorkdayData {
  userId: string;
  jobId: string;
  workDate?: Date | null;
  startTime?: Date | null;
  endTime?: Date | null;
  breakMinutes: number;
  minutes?: number | null;
  isIncomplete: boolean;
  description?: string | null;
}

export interface UpdateWorkdayData {
  workDate?: Date | null;
  startTime?: Date | null;
  endTime?: Date | null;
  breakMinutes?: number;
  minutes?: number | null;
  isIncomplete?: boolean;
  description?: string | null;
}

// Lista jornadas del usuario (opcionalmente filtradas por jobId)
export async function findWorkdaysByUserId(userId: string, jobId?: string) {
  const filter = jobId ? { userId, jobId } : { userId };
  return db.orm.public.Workday.where(filter).all();
}

// Busca una jornada por ID y userId
export async function findWorkdayByIdAndUserId(id: string, userId: string) {
  return db.orm.public.Workday.where({ id, userId }).first();
}

// Crea una jornada
export async function createWorkdayRecord(data: CreateWorkdayData) {
  return db.orm.public.Workday.create({
    userId: data.userId,
    jobId: data.jobId,
    workDate: data.workDate ?? null,
    startTime: data.startTime ?? null,
    endTime: data.endTime ?? null,
    breakMinutes: data.breakMinutes,
    minutes: data.minutes ?? null,
    isIncomplete: data.isIncomplete,
    description: data.description ?? null,
  });
}

// Actualiza una jornada del usuario
export async function updateWorkdayRecord(id: string, userId: string, data: UpdateWorkdayData) {
  const existing = await db.orm.public.Workday.where({ id, userId }).first();
  if (!existing) {
    return null;
  }

  const payload: Record<string, unknown> = {};
  if (data.workDate !== undefined) payload.workDate = data.workDate;
  if (data.startTime !== undefined) payload.startTime = data.startTime;
  if (data.endTime !== undefined) payload.endTime = data.endTime;
  if (data.breakMinutes !== undefined) payload.breakMinutes = data.breakMinutes;
  if (data.minutes !== undefined) payload.minutes = data.minutes;
  if (data.isIncomplete !== undefined) payload.isIncomplete = data.isIncomplete;
  if (data.description !== undefined) payload.description = data.description;

  await db.orm.public.Workday.where({ id, userId }).update(payload);
  return db.orm.public.Workday.where({ id, userId }).first();
}

// Elimina una jornada del usuario
export async function deleteWorkdayRecord(id: string, userId: string) {
  const existing = await db.orm.public.Workday.where({ id, userId }).first();
  if (!existing) {
    return null;
  }

  await db.orm.public.Workday.where({ id, userId }).delete();
  return existing;
}