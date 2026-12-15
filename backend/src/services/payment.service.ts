// Reglas de negocio de Cobros:
// - Permite cobros sin importe definido todavía (isIncomplete = true).
// - Solo los cobros en estado PAID con importe > 0 alimentan el ingreso concreto.
// - Sincroniza hasPendingData en el trabajo padre.

import * as jobModel from "../models/job.model";
import * as paymentModel from "../models/payment.model";
import { syncJobPendingData } from "./job.service";
import { isPaymentIncomplete, toSafeNumber, toValidDate } from "../utils/metrics.util";

export interface CreatePaymentInput {
  jobId: string;
  amount?: number | null;
  status?: "PENDING" | "PAID" | "CANCELLED";
  method?: "CASH" | "TRANSFER" | null;
  dueDate?: string | Date | null;
  paidAt?: string | Date | null;
  notes?: string | null;
}

export interface UpdatePaymentInput {
  amount?: number | null;
  status?: "PENDING" | "PAID" | "CANCELLED";
  method?: "CASH" | "TRANSFER" | null;
  dueDate?: string | Date | null;
  paidAt?: string | Date | null;
  notes?: string | null;
}

// Lista cobros del usuario
export async function listPaymentsService(userId: string, jobId?: string) {
  try {
    const payments = await paymentModel.findPaymentsByUserId(userId, jobId);
    return { status: 200, payments };
  } catch (err) {
    console.error("Error en listPaymentsService:", err);
    return { status: 500, message: "Error al obtener los cobros" };
  }
}

// Crea un cobro vinculado a un trabajo del usuario
export async function createPaymentService(userId: string, input: CreatePaymentInput) {
  if (!input.jobId || typeof input.jobId !== "string") {
    return { status: 400, message: "El identificador del trabajo es obligatorio" };
  }

  const job = await jobModel.findJobByIdAndUserId(input.jobId, userId);
  if (!job) {
    return { status: 404, message: "Trabajo no encontrado" };
  }

  const amount = input.amount !== undefined ? toSafeNumber(input.amount) : null;
  if (input.amount !== undefined && input.amount !== null && amount === null) {
    return { status: 400, message: "El importe del cobro no es válido" };
  }

  const dueDate = input.dueDate !== undefined ? toValidDate(input.dueDate) : null;
  const paidAt = input.paidAt !== undefined ? toValidDate(input.paidAt) : null;

  if (input.dueDate && !dueDate) {
    return { status: 400, message: "La fecha prevista de cobro no es válida" };
  }
  if (input.paidAt && !paidAt) {
    return { status: 400, message: "La fecha de cobro no es válida" };
  }

  const status = input.status ?? "PENDING";
  if (input.method !== undefined && input.method !== null && input.method !== "CASH" && input.method !== "TRANSFER") {
    return { status: 400, message: "La forma de pago no es válida" };
  }
  const incomplete = isPaymentIncomplete(amount);

  try {
    const payment = await paymentModel.createPaymentRecord({
      userId,
      jobId: input.jobId,
      amount,
      status,
      method: input.method ?? null,
      isIncomplete: incomplete,
      dueDate,
      paidAt: status === "PAID" ? paidAt ?? new Date() : paidAt,
      notes: input.notes?.trim() || null,
    });

    await syncJobPendingData(input.jobId, userId);

    return {
      status: 201,
      payment,
    };
  } catch (err) {
    console.error("Error en createPaymentService:", err);
    return { status: 500, message: "Error al registrar el cobro" };
  }
}

// Actualiza un cobro existente del usuario
export async function updatePaymentService(
  paymentId: string,
  userId: string,
  input: UpdatePaymentInput
) {
  const existing = await paymentModel.findPaymentByIdAndUserId(paymentId, userId);
  if (!existing) {
    return { status: 404, message: "Cobro no encontrado" };
  }

  const amount =
    input.amount !== undefined
      ? input.amount === null
        ? null
        : toSafeNumber(input.amount)
      : toSafeNumber(existing.amount);

  if (input.amount !== undefined && input.amount !== null && amount === null) {
    return { status: 400, message: "El importe del cobro no es válido" };
  }

  const dueDate =
    input.dueDate !== undefined
      ? input.dueDate === null
        ? null
        : toValidDate(input.dueDate)
      : existing.dueDate;

  const paidAt =
    input.paidAt !== undefined
      ? input.paidAt === null
        ? null
        : toValidDate(input.paidAt)
      : existing.paidAt;

  if (input.dueDate && !dueDate) {
    return { status: 400, message: "La fecha prevista de cobro no es válida" };
  }
  if (input.paidAt && !paidAt) {
    return { status: 400, message: "La fecha de cobro no es válida" };
  }

  const nextStatus = input.status ?? existing.status;
  if (input.method !== undefined && input.method !== null && input.method !== "CASH" && input.method !== "TRANSFER") {
    return { status: 400, message: "La forma de pago no es válida" };
  }
  const incomplete = isPaymentIncomplete(amount);

  const dataToUpdate: paymentModel.UpdatePaymentData = {
    amount,
    status: nextStatus,
    isIncomplete: incomplete,
    dueDate,
    paidAt:
      nextStatus === "PAID" && !paidAt && input.paidAt === undefined
        ? new Date()
        : paidAt,
  };

  if (input.notes !== undefined) {
    dataToUpdate.notes = input.notes ? input.notes.trim() : null;
  }
  if (input.method !== undefined) {
    dataToUpdate.method = input.method;
  }

  try {
    const updated = await paymentModel.updatePaymentRecord(paymentId, userId, dataToUpdate);
    await syncJobPendingData(existing.jobId, userId);

    return {
      status: 200,
      payment: updated,
    };
  } catch (err) {
    console.error("Error en updatePaymentService:", err);
    return { status: 500, message: "Error al actualizar el cobro" };
  }
}

// Elimina un cobro y resincroniza el estado pendiente del trabajo
export async function deletePaymentService(paymentId: string, userId: string) {
  try {
    const deleted = await paymentModel.deletePaymentRecord(paymentId, userId);
    if (!deleted) {
      return { status: 404, message: "Cobro no encontrado" };
    }

    await syncJobPendingData(deleted.jobId, userId);

    return {
      status: 200,
      message: "Cobro eliminado correctamente",
    };
  } catch (err) {
    console.error("Error en deletePaymentService:", err);
    return { status: 500, message: "Error al eliminar el cobro" };
  }
}
