// Acceso exclusivo a la tabla Payment mediante Prisma v8 (db.orm).

import { db } from "../prisma/db";

export interface CreatePaymentData {
  userId: string;
  jobId: string;
  amount?: string | number | null;
  status?: "PENDING" | "PAID" | "CANCELLED";
  method?: "CASH" | "TRANSFER" | null;
  isIncomplete: boolean;
  dueDate?: Date | null;
  paidAt?: Date | null;
  notes?: string | null;
}

export interface UpdatePaymentData {
  amount?: string | number | null;
  status?: "PENDING" | "PAID" | "CANCELLED";
  method?: "CASH" | "TRANSFER" | null;
  isIncomplete?: boolean;
  dueDate?: Date | null;
  paidAt?: Date | null;
  notes?: string | null;
}

function normalizeAmountField(value: string | number | null | undefined): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  return String(value);
}

// Lista cobros del usuario (opcionalmente filtrados por jobId)
export async function findPaymentsByUserId(userId: string, jobId?: string) {
  const filter = jobId ? { userId, jobId } : { userId };
  return db.orm.public.Payment.where(filter).all();
}

// Busca un cobro por ID y userId
export async function findPaymentByIdAndUserId(id: string, userId: string) {
  return db.orm.public.Payment.where({ id, userId }).first();
}

// Crea un cobro
export async function createPaymentRecord(data: CreatePaymentData) {
  return db.orm.public.Payment.create({
    userId: data.userId,
    jobId: data.jobId,
    amount: normalizeAmountField(data.amount) ?? null,
    status: data.status ?? "PENDING",
    method: data.method ?? null,
    isIncomplete: data.isIncomplete,
    dueDate: data.dueDate ?? null,
    paidAt: data.paidAt ?? null,
    notes: data.notes ?? null,
  });
}

// Actualiza un cobro del usuario
export async function updatePaymentRecord(id: string, userId: string, data: UpdatePaymentData) {
  const existing = await db.orm.public.Payment.where({ id, userId }).first();
  if (!existing) {
    return null;
  }

  const payload: Record<string, unknown> = {};
  if (data.amount !== undefined) payload.amount = normalizeAmountField(data.amount);
  if (data.status !== undefined) payload.status = data.status;
  if (data.method !== undefined) payload.method = data.method;
  if (data.isIncomplete !== undefined) payload.isIncomplete = data.isIncomplete;
  if (data.dueDate !== undefined) payload.dueDate = data.dueDate;
  if (data.paidAt !== undefined) payload.paidAt = data.paidAt;
  if (data.notes !== undefined) payload.notes = data.notes;

  await db.orm.public.Payment.where({ id, userId }).update(payload);
  return db.orm.public.Payment.where({ id, userId }).first();
}

// Elimina un cobro del usuario
export async function deletePaymentRecord(id: string, userId: string) {
  const existing = await db.orm.public.Payment.where({ id, userId }).first();
  if (!existing) {
    return null;
  }

  await db.orm.public.Payment.where({ id, userId }).delete();
  return existing;
}
