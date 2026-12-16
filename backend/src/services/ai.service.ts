// Valida y normaliza la interpretación por IA y la creación en lote de trabajos.

import {
  createBatchJobsWithChildrenRecord,
  requestParsedBatch,
  requestParsedForm,
  type BatchJobCreateBundle,
} from "../models/ai.model";
import type {
  BatchJobType,
  BatchPaymentMethod,
  BatchPaymentStatus,
  ParsedBatchJob,
  ParsedBatchPayment,
  ParsedBatchWorkday,
} from "../utils/aiBatchParser.util";
import type {
  AiFormTarget,
  ParsedFormResult,
  ParsedJobForm,
  ParsedPaymentForm,
  ParsedWorkdayForm,
} from "../utils/aiFormParser.util";

const MS_PER_MINUTE = 60 * 1000;
const MIN_DURATION_MINUTES = 1;
const MAX_DURATION_MINUTES = 1440;

const VALID_TARGETS: readonly AiFormTarget[] = ["job", "workday", "payment"];
const VALID_JOB_TYPES = new Set<BatchJobType>(["EVENT", "PROJECT", "EMPLOYMENT", "SERVICE"]);
const VALID_PAYMENT_STATUSES = new Set<BatchPaymentStatus>(["PENDING", "PAID", "CANCELLED"]);
const VALID_PAYMENT_METHODS = new Set<BatchPaymentMethod>(["CASH", "TRANSFER"]);

export interface NormalizedBatchWorkdayInput {
  workDate: string | null;
  startTime: string | null;
  endTime: string | null;
  breakMinutes: number;
  description: string | null;
  timezoneOffsetMinutes?: number | null;
}

export interface NormalizedBatchPaymentInput {
  amount: number | null;
  status: BatchPaymentStatus;
  method: BatchPaymentMethod | null;
  date: string | null;
  notes: string | null;
  timezoneOffsetMinutes?: number | null;
}

export interface NormalizedBatchJobInput {
  title: string;
  type: BatchJobType;
  clientName: string | null;
  expectedIncome: number | null;
  hourlyRate: number | null;
  notes: string | null;
  workdays: NormalizedBatchWorkdayInput[];
  payments: NormalizedBatchPaymentInput[];
}

function createHttpError(message: string, statusCode: number): Error {
  const error = new Error(message);
  (error as Error & { statusCode?: number }).statusCode = statusCode;
  return error;
}

function toNullableNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return value;
}

function toNullableString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const clean = value.trim();
  return clean.length > 0 ? clean : null;
}

// Valida formato YYYY-MM-DD si viene informado
function normalizeDateString(value: unknown): string | null {
  const clean = toNullableString(value);
  if (!clean) {
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return null;
  }
  return clean;
}

// Valida formato HH:MM (00:00 a 23:59) si viene informado
function normalizeTimeString(value: unknown): string | null {
  const clean = toNullableString(value);
  if (!clean) {
    return null;
  }
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(clean);
  if (!match) {
    return null;
  }
  return `${match[1]}:${match[2]}`;
}

// Parsea "YYYY-MM-DD" en números validados para evitar tipos undefined con acceso indexado estricto
function parseYearMonthDay(dateStr: string): { year: number; month: number; day: number } | null {
  const parts = dateStr.split("-");
  if (parts.length !== 3) {
    return null;
  }
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  return { year, month, day };
}

// Parsea "HH:MM" en horas y minutos validados para evitar tipos undefined con acceso indexado estricto
function parseHoursMinutes(timeStr: string): { hours: number; minutes: number } | null {
  const parts = timeStr.split(":");
  if (parts.length !== 2) {
    return null;
  }
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) {
    return null;
  }
  return { hours, minutes };
}

function normalizeTimezoneOffset(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < -840 || value > 840) {
    return null;
  }
  return value;
}

// Convierte fecha YYYY-MM-DD y hora HH:MM en Date respetando la zona horaria del cliente si se envía
function buildDateTimeFromParts(
  dateStr: string,
  timeStr: string,
  crossesMidnight: boolean,
  timezoneOffsetMinutes: number | null = null
): Date {
  const parsedDate = parseYearMonthDay(dateStr);
  const parsedTime = parseHoursMinutes(timeStr);
  if (!parsedDate || !parsedTime) {
    return new Date();
  }

  if (timezoneOffsetMinutes !== null) {
    const utcMs = Date.UTC(
      parsedDate.year,
      parsedDate.month - 1,
      parsedDate.day + (crossesMidnight ? 1 : 0),
      parsedTime.hours,
      parsedTime.minutes,
      0,
      0
    );
    return new Date(utcMs + timezoneOffsetMinutes * MS_PER_MINUTE);
  }

  return new Date(
    parsedDate.year,
    parsedDate.month - 1,
    parsedDate.day + (crossesMidnight ? 1 : 0),
    parsedTime.hours,
    parsedTime.minutes,
    0,
    0
  );
}

// Construye un Date al mediodía local (o UTC si no llega offset) para fechas sin hora
function buildMiddayDate(
  dateStr: string,
  timezoneOffsetMinutes: number | null = null
): Date | null {
  const parsedDate = parseYearMonthDay(dateStr);
  if (!parsedDate) {
    return null;
  }
  if (timezoneOffsetMinutes !== null) {
    const utcMs = Date.UTC(parsedDate.year, parsedDate.month - 1, parsedDate.day, 12, 0, 0, 0);
    return new Date(utcMs + timezoneOffsetMinutes * MS_PER_MINUTE);
  }
  return new Date(`${dateStr}T12:00:00`);
}

// Calcula la duración neta en minutos descontando descanso y contemplando cruce de medianoche
function computeWorkdayDuration(
  startTime: string | null,
  endTime: string | null,
  breakMinutes: number
): { minutes: number | null; isIncomplete: boolean; crossesMidnight: boolean } {
  if (!startTime || !endTime) {
    return { minutes: null, isIncomplete: true, crossesMidnight: false };
  }

  const startParts = parseHoursMinutes(startTime);
  const endParts = parseHoursMinutes(endTime);
  if (!startParts || !endParts) {
    return { minutes: null, isIncomplete: true, crossesMidnight: false };
  }

  const startTotal = startParts.hours * 60 + startParts.minutes;
  let endTotal = endParts.hours * 60 + endParts.minutes;
  const crossesMidnight = endTotal <= startTotal;

  if (crossesMidnight) {
    endTotal += 1440;
  }

  const netMinutes = endTotal - startTotal - breakMinutes;
  if (netMinutes < MIN_DURATION_MINUTES || netMinutes > MAX_DURATION_MINUTES) {
    return { minutes: null, isIncomplete: true, crossesMidnight };
  }

  return { minutes: netMinutes, isIncomplete: false, crossesMidnight };
}

function sanitizeParsedResult(target: AiFormTarget, raw: ParsedFormResult): ParsedFormResult {
  if (target === "job") {
    const r = raw as ParsedJobForm;
    return {
      title: toNullableString(r.title),
      type: typeof r.type === "string" && VALID_JOB_TYPES.has(r.type as BatchJobType)
        ? (r.type as BatchJobType)
        : null,
      clientName: toNullableString(r.clientName),
      expectedIncome: toNullableNumber(r.expectedIncome),
      hourlyRate: toNullableNumber(r.hourlyRate),
      notes: toNullableString(r.notes),
    };
  }

  if (target === "workday") {
    const r = raw as ParsedWorkdayForm;
    const breakVal = toNullableNumber(r.breakMinutes);
    return {
      workDate: normalizeDateString(r.workDate),
      startTime: normalizeTimeString(r.startTime),
      endTime: normalizeTimeString(r.endTime),
      breakMinutes: breakVal !== null ? Math.trunc(breakVal) : null,
      description: toNullableString(r.description),
    };
  }

  const r = raw as ParsedPaymentForm;
  return {
    amount: toNullableNumber(r.amount),
    status: typeof r.status === "string" && VALID_PAYMENT_STATUSES.has(r.status as BatchPaymentStatus)
      ? (r.status as BatchPaymentStatus)
      : null,
    method: typeof r.method === "string" && VALID_PAYMENT_METHODS.has(r.method as BatchPaymentMethod)
      ? (r.method as BatchPaymentMethod)
      : null,
    date: normalizeDateString(r.date),
    notes: toNullableString(r.notes),
  };
}

function sanitizeBatchWorkday(raw: ParsedBatchWorkday): NormalizedBatchWorkdayInput {
  const breakRaw = toNullableNumber(raw.breakMinutes);
  const breakMinutes = breakRaw !== null ? Math.trunc(breakRaw) : 0;

  return {
    workDate: normalizeDateString(raw.workDate),
    startTime: normalizeTimeString(raw.startTime),
    endTime: normalizeTimeString(raw.endTime),
    breakMinutes: breakMinutes >= 0 ? breakMinutes : 0,
    description: toNullableString(raw.description),
  };
}

function sanitizeBatchPayment(raw: ParsedBatchPayment): NormalizedBatchPaymentInput {
  const status: BatchPaymentStatus =
    typeof raw.status === "string" && VALID_PAYMENT_STATUSES.has(raw.status as BatchPaymentStatus)
      ? (raw.status as BatchPaymentStatus)
      : "PENDING";
  const method: BatchPaymentMethod | null =
    typeof raw.method === "string" && VALID_PAYMENT_METHODS.has(raw.method as BatchPaymentMethod)
      ? (raw.method as BatchPaymentMethod)
      : null;

  return {
    amount: toNullableNumber(raw.amount),
    status,
    method,
    date: normalizeDateString(raw.date),
    notes: toNullableString(raw.notes),
  };
}

function sanitizeBatchJob(raw: ParsedBatchJob): NormalizedBatchJobInput | null {
  const title = toNullableString(raw.title);
  const workdays = Array.isArray(raw.workdays) ? raw.workdays.map(sanitizeBatchWorkday) : [];
  const payments = Array.isArray(raw.payments) ? raw.payments.map(sanitizeBatchPayment) : [];

  if (!title && workdays.length === 0 && payments.length === 0) {
    return null;
  }

  const type: BatchJobType =
    typeof raw.type === "string" && VALID_JOB_TYPES.has(raw.type as BatchJobType)
      ? (raw.type as BatchJobType)
      : "PROJECT";

  return {
    title: title || "Trabajo sin título",
    type,
    clientName: toNullableString(raw.clientName),
    expectedIncome: toNullableNumber(raw.expectedIncome),
    hourlyRate: toNullableNumber(raw.hourlyRate),
    notes: toNullableString(raw.notes),
    workdays,
    payments,
  };
}

// Valida la entrada y devuelve campos normalizados para autocompletar un formulario
export async function parseFormTextService(
  targetInput: unknown,
  textInput: unknown
): Promise<ParsedFormResult> {
  if (typeof targetInput !== "string" || !VALID_TARGETS.includes(targetInput as AiFormTarget)) {
    throw createHttpError("Destino de formulario no válido.", 400);
  }

  if (typeof textInput !== "string" || textInput.trim().length === 0) {
    throw createHttpError("El texto para el asistente no puede estar vacío.", 400);
  }

  const target = targetInput as AiFormTarget;
  const rawResult = await requestParsedForm(target, textInput.trim());
  return sanitizeParsedResult(target, rawResult);
}

// Interpreta un texto plano en uno o varios trabajos con sus jornadas y cobros para revisión
export async function parseBatchTextService(
  textInput: unknown
): Promise<{ jobs: NormalizedBatchJobInput[] }> {
  if (typeof textInput !== "string" || textInput.trim().length === 0) {
    throw createHttpError("Escribe una descripción antes de interpretar con IA.", 400);
  }

  const rawPayload = await requestParsedBatch(textInput.trim());
  const rawJobs = Array.isArray(rawPayload?.jobs) ? rawPayload.jobs : [];
  const jobs = rawJobs
    .map(sanitizeBatchJob)
    .filter((item): item is NormalizedBatchJobInput => item !== null);

  if (jobs.length === 0) {
    throw createHttpError(
      "No se pudo detectar ningún trabajo, jornada o cobro en el texto indicado.",
      400
    );
  }

  return { jobs };
}

// Persiste uno o varios trabajos con sus jornadas y cobros para el usuario autenticado
export async function applyBatchService(userId: string, jobsInput: unknown) {
  if (!Array.isArray(jobsInput) || jobsInput.length === 0) {
    throw createHttpError("Debes incluir al menos un trabajo para guardar.", 400);
  }

  const normalizedJobs: NormalizedBatchJobInput[] = [];

  for (const item of jobsInput) {
    if (!item || typeof item !== "object") {
      throw createHttpError("Estructura de trabajo no válida.", 400);
    }

    const record = item as Record<string, unknown>;
    const title = toNullableString(record.title);
    if (!title) {
      throw createHttpError("Cada trabajo debe tener un nombre válido.", 400);
    }

    const type: BatchJobType =
      typeof record.type === "string" && VALID_JOB_TYPES.has(record.type as BatchJobType)
        ? (record.type as BatchJobType)
        : "PROJECT";

    const rawWorkdays = Array.isArray(record.workdays) ? record.workdays : [];
    const workdays: NormalizedBatchWorkdayInput[] = rawWorkdays.map((w) => {
      const wObj = (w && typeof w === "object" ? w : {}) as ParsedBatchWorkday & {
        timezoneOffsetMinutes?: unknown;
      };
      const breakVal = toNullableNumber(wObj.breakMinutes);
      if (
        wObj.breakMinutes !== undefined &&
        wObj.breakMinutes !== null &&
        (breakVal === null || !Number.isInteger(breakVal))
      ) {
        throw createHttpError("El descanso de una jornada debe ser un entero >= 0 minutos.", 400);
      }
      return {
        ...sanitizeBatchWorkday(wObj),
        timezoneOffsetMinutes: normalizeTimezoneOffset(wObj.timezoneOffsetMinutes),
      };
    });

    const rawPayments = Array.isArray(record.payments) ? record.payments : [];
    const payments: NormalizedBatchPaymentInput[] = rawPayments.map((p) => {
      const pObj = (p && typeof p === "object" ? p : {}) as ParsedBatchPayment & {
        timezoneOffsetMinutes?: unknown;
      };
      const amountVal = toNullableNumber(pObj.amount);
      if (pObj.amount !== undefined && pObj.amount !== null && amountVal === null) {
        throw createHttpError("El importe de un cobro debe ser válido y >= 0.", 400);
      }
      return {
        ...sanitizeBatchPayment(pObj),
        timezoneOffsetMinutes: normalizeTimezoneOffset(pObj.timezoneOffsetMinutes),
      };
    });

    const expectedIncomeVal = toNullableNumber(record.expectedIncome);
    if (record.expectedIncome !== undefined && record.expectedIncome !== null && expectedIncomeVal === null) {
      throw createHttpError("El ingreso acordado debe ser válido y >= 0.", 400);
    }

    const hourlyRateVal = toNullableNumber(record.hourlyRate);
    if (record.hourlyRate !== undefined && record.hourlyRate !== null && hourlyRateVal === null) {
      throw createHttpError("La tarifa por hora debe ser válida y >= 0.", 400);
    }

    normalizedJobs.push({
      title,
      type,
      clientName: toNullableString(record.clientName),
      expectedIncome: expectedIncomeVal,
      hourlyRate: hourlyRateVal,
      notes: toNullableString(record.notes),
      workdays,
      payments,
    });
  }

  const bundles: BatchJobCreateBundle[] = normalizedJobs.map((jobItem) => {
    const workdaysData = jobItem.workdays.map((w) => {
      const duration = computeWorkdayDuration(w.startTime, w.endTime, w.breakMinutes);
      const baseDate = w.workDate ?? null;
      const dateForTimes = baseDate ?? new Date().toISOString().slice(0, 10);
      const tzOffset = w.timezoneOffsetMinutes ?? null;

      return {
        workDate: baseDate ? buildMiddayDate(baseDate, tzOffset) : null,
        startTime: w.startTime
          ? buildDateTimeFromParts(dateForTimes, w.startTime, false, tzOffset)
          : null,
        endTime: w.endTime
          ? buildDateTimeFromParts(dateForTimes, w.endTime, duration.crossesMidnight, tzOffset)
          : null,
        breakMinutes: w.breakMinutes,
        minutes: duration.minutes,
        isIncomplete: duration.isIncomplete,
        description: w.description,
      };
    });

    const paymentsData = jobItem.payments.map((p) => {
      const isIncomplete = p.amount === null || p.amount <= 0;
      const tzOffset = p.timezoneOffsetMinutes ?? null;
      const isoDate = p.date ? buildMiddayDate(p.date, tzOffset) : null;

      return {
        amount: p.amount,
        status: p.status,
        method: p.method,
        isIncomplete,
        paidAt: p.status === "PAID" ? isoDate : null,
        dueDate: p.status === "PENDING" ? isoDate : null,
        notes: p.notes,
      };
    });

    return {
      jobData: {
        userId,
        title: jobItem.title,
        type: jobItem.type,
        clientName: jobItem.clientName,
        expectedIncome: jobItem.expectedIncome,
        hourlyRate: jobItem.hourlyRate,
        notes: jobItem.notes,
      },
      workdaysData,
      paymentsData,
    };
  });

  const createdJobs = await createBatchJobsWithChildrenRecord(bundles);

  return {
    createdCount: createdJobs.length,
    jobs: createdJobs,
  };
}