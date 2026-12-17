// Reglas de negocio de Jornadas:
// - Permite registrar jornadas sin fecha, sin salida o sin duración cerrada (isIncomplete = true).
// - Calcula duración contemplando cruces de medianoche (+24h si endTime <= startTime) y descansos.
// - Sincroniza hasPendingData en el trabajo padre.

import * as jobModel from "../models/job.model";
import * as workdayModel from "../models/workday.model";
import { syncJobPendingData } from "./job.service";
import {
  calculateDurationMinutes,
  isWorkdayIncomplete,
  toSafeNumber,
  toValidDate,
} from "../utils/metrics.util";

export interface CreateWorkdayInput {
  jobId: string;
  workDate?: string | Date | null;
  startTime?: string | Date | null;
  endTime?: string | Date | null;
  breakMinutes?: number | null;
  minutes?: number | null;
  description?: string | null;
}

export interface UpdateWorkdayInput {
  workDate?: string | Date | null;
  startTime?: string | Date | null;
  endTime?: string | Date | null;
  breakMinutes?: number | null;
  minutes?: number | null;
  description?: string | null;
}

function normalizeBreakMinutes(
  input: number | null | undefined,
  fallback = 0
): { value: number; error?: string } {
  if (input === undefined) {
    return { value: fallback };
  }
  if (input === null) {
    return { value: 0 };
  }

  const parsed = toSafeNumber(input);
  if (parsed === null || !Number.isInteger(parsed) || parsed < 0) {
    return { value: fallback, error: "El descanso en minutos debe ser un entero mayor o igual a 0" };
  }

  return { value: parsed };
}

// Resuelve minutos cerrados y estado incompleto a partir de startTime, endTime, breakMinutes y minutes
function resolveWorkdayTiming(params: {
  startTime?: Date | null;
  endTime?: Date | null;
  breakMinutes: number;
  explicitMinutes?: number | null;
}): { minutes: number | null; isIncomplete: boolean; error?: string } {
  if (params.startTime && params.endTime) {
    const calc = calculateDurationMinutes(
      params.startTime,
      params.endTime,
      params.breakMinutes
    );
    if (calc.error) {
      return { minutes: null, isIncomplete: true, error: calc.error };
    }

    const minutes = calc.minutes ?? null;
    return {
      minutes,
      isIncomplete: isWorkdayIncomplete({
        startTime: params.startTime,
        endTime: params.endTime,
        minutes,
      }),
    };
  }

  if (typeof params.explicitMinutes === "number" && params.explicitMinutes > 0) {
    const netMinutes = Math.round(params.explicitMinutes) - params.breakMinutes;
    if (netMinutes <= 0) {
      return {
        minutes: null,
        isIncomplete: true,
        error: "La duración restante tras descontar el descanso debe ser mayor a 0 minutos",
      };
    }

    return {
      minutes: netMinutes,
      isIncomplete: false,
    };
  }

  return {
    minutes: null,
    isIncomplete: true,
  };
}

// Lista jornadas del usuario
export async function listWorkdaysService(userId: string, jobId?: string) {
  try {
    const workdays = await workdayModel.findWorkdaysByUserId(userId, jobId);
    return { status: 200, workdays };
  } catch (err) {
    console.error("Error en listWorkdaysService:", err);
    return { status: 500, message: "Error al obtener las jornadas" };
  }
}

// Crea una jornada asociada a un trabajo del usuario
export async function createWorkdayService(userId: string, input: CreateWorkdayInput) {
  if (!input.jobId || typeof input.jobId !== "string") {
    return { status: 400, message: "El identificador del trabajo es obligatorio" };
  }

  const job = await jobModel.findJobByIdAndUserId(input.jobId, userId);
  if (!job) {
    return { status: 404, message: "Trabajo no encontrado" };
  }

  const workDate = input.workDate !== undefined ? toValidDate(input.workDate) : null;
  const startTime = input.startTime !== undefined ? toValidDate(input.startTime) : null;
  const endTime = input.endTime !== undefined ? toValidDate(input.endTime) : null;

  if (input.workDate && !workDate) {
    return { status: 400, message: "La fecha de la jornada no es válida" };
  }
  if (input.startTime && !startTime) {
    return { status: 400, message: "La hora de entrada no es válida" };
  }
  if (input.endTime && !endTime) {
    return { status: 400, message: "La hora de salida no es válida" };
  }

  const breakCheck = normalizeBreakMinutes(input.breakMinutes, 0);
  if (breakCheck.error) {
    return { status: 400, message: breakCheck.error };
  }

  const timing = resolveWorkdayTiming({
    startTime,
    endTime,
    breakMinutes: breakCheck.value,
    explicitMinutes: input.minutes ?? null,
  });

  if (timing.error) {
    return { status: 400, message: timing.error };
  }

  try {
    const workday = await workdayModel.createWorkdayRecord({
      userId,
      jobId: input.jobId,
      workDate,
      startTime,
      endTime,
      breakMinutes: breakCheck.value,
      minutes: timing.minutes,
      isIncomplete: timing.isIncomplete,
      description: input.description?.trim() || null,
    });

    await syncJobPendingData(input.jobId, userId);

    return {
      status: 201,
      workday,
    };
  } catch (err) {
    console.error("Error en createWorkdayService:", err);
    return { status: 500, message: "Error al registrar la jornada" };
  }
}

// Actualiza una jornada (por ejemplo, añadir endTime posteriormente para cerrarla o ajustar descanso)
export async function updateWorkdayService(
  workdayId: string,
  userId: string,
  input: UpdateWorkdayInput
) {
  const existing = await workdayModel.findWorkdayByIdAndUserId(workdayId, userId);
  if (!existing) {
    return { status: 404, message: "Jornada no encontrada" };
  }

  const workDate =
    input.workDate !== undefined
      ? input.workDate === null
        ? null
        : toValidDate(input.workDate)
      : existing.workDate;

  const startTime =
    input.startTime !== undefined
      ? input.startTime === null
        ? null
        : toValidDate(input.startTime)
      : existing.startTime;

  const endTime =
    input.endTime !== undefined
      ? input.endTime === null
        ? null
        : toValidDate(input.endTime)
      : existing.endTime;

  if (input.workDate && !workDate) {
    return { status: 400, message: "La fecha de la jornada no es válida" };
  }
  if (input.startTime && !startTime) {
    return { status: 400, message: "La hora de entrada no es válida" };
  }
  if (input.endTime && !endTime) {
    return { status: 400, message: "La hora de salida no es válida" };
  }

  const existingBreak =
    typeof existing.breakMinutes === "number" ? existing.breakMinutes : 0;
  const breakCheck = normalizeBreakMinutes(input.breakMinutes, existingBreak);
  if (breakCheck.error) {
    return { status: 400, message: breakCheck.error };
  }

  const hasTimingUpdate =
    input.startTime !== undefined || input.endTime !== undefined;
  const explicitMinutes =
    input.minutes !== undefined
      ? input.minutes
      : hasTimingUpdate
        ? null
        : existing.minutes;

  const timing = resolveWorkdayTiming({
    startTime,
    endTime,
    breakMinutes: breakCheck.value,
    explicitMinutes,
  });

  if (timing.error) {
    return { status: 400, message: timing.error };
  }

  const dataToUpdate: workdayModel.UpdateWorkdayData = {
    workDate,
    startTime,
    endTime,
    breakMinutes: breakCheck.value,
    minutes: timing.minutes,
    isIncomplete: timing.isIncomplete,
  };

  if (input.description !== undefined) {
    dataToUpdate.description = input.description ? input.description.trim() : null;
  }

  try {
    const updated = await workdayModel.updateWorkdayRecord(workdayId, userId, dataToUpdate);
    await syncJobPendingData(existing.jobId, userId);

    return {
      status: 200,
      workday: updated,
    };
  } catch (err) {
    console.error("Error en updateWorkdayService:", err);
    return { status: 500, message: "Error al actualizar la jornada" };
  }
}

// Elimina una jornada y resincroniza el estado pendiente del trabajo
export async function deleteWorkdayService(workdayId: string, userId: string) {
  try {
    const deleted = await workdayModel.deleteWorkdayRecord(workdayId, userId);
    if (!deleted) {
      return { status: 404, message: "Jornada no encontrada" };
    }

    await syncJobPendingData(deleted.jobId, userId);

    return {
      status: 200,
      message: "Jornada eliminada correctamente",
    };
  } catch (err) {
    console.error("Error en deleteWorkdayService:", err);
    return { status: 500, message: "Error al eliminar la jornada" };
  }
}