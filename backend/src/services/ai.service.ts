import { requestParsedForm } from "../models/ai.model";
import type {
  AiFormTarget,
  ParsedFormResult,
  ParsedJobForm,
  ParsedPaymentForm,
  ParsedWorkdayForm,
} from "../utils/aiFormParser.util";

const VALID_TARGETS: readonly AiFormTarget[] = ["job", "workday", "payment"];
const VALID_JOB_TYPES = new Set(["EVENT", "PROJECT", "EMPLOYMENT", "SERVICE"]);
const VALID_PAYMENT_STATUSES = new Set(["PENDING", "PAID", "CANCELLED"]);
const VALID_PAYMENT_METHODS = new Set(["CASH", "TRANSFER"]);

function toNullableNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  return value;
}

function toNullableString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const clean = value.trim();
  return clean.length > 0 ? clean : null;
}

function sanitizeParsedResult(target: AiFormTarget, raw: ParsedFormResult): ParsedFormResult {
  if (target === "job") {
    const r = raw as ParsedJobForm;
    const clean: ParsedJobForm = {
      title: toNullableString(r.title),
      type: typeof r.type === "string" && VALID_JOB_TYPES.has(r.type) ? r.type : null,
      clientName: toNullableString(r.clientName),
      expectedIncome: toNullableNumber(r.expectedIncome),
      hourlyRate: toNullableNumber(r.hourlyRate),
      notes: toNullableString(r.notes),
    };
    return clean;
  }

  if (target === "workday") {
    const r = raw as ParsedWorkdayForm;
    const breakVal = toNullableNumber(r.breakMinutes);
    const clean: ParsedWorkdayForm = {
      workDate: toNullableString(r.workDate),
      startTime: toNullableString(r.startTime),
      endTime: toNullableString(r.endTime),
      breakMinutes: breakVal !== null ? Math.trunc(breakVal) : null,
      description: toNullableString(r.description),
    };
    return clean;
  }

  const r = raw as ParsedPaymentForm;
  const clean: ParsedPaymentForm = {
    amount: toNullableNumber(r.amount),
    status: typeof r.status === "string" && VALID_PAYMENT_STATUSES.has(r.status) ? r.status : null,
    method: typeof r.method === "string" && VALID_PAYMENT_METHODS.has(r.method) ? r.method : null,
    date: toNullableString(r.date),
    notes: toNullableString(r.notes),
  };
  return clean;
}

// Valida la entrada y devuelve campos normalizados para autocompletar el formulario
export async function parseFormTextService(targetInput: unknown, textInput: unknown): Promise<ParsedFormResult> {
  if (typeof targetInput !== "string" || !VALID_TARGETS.includes(targetInput as AiFormTarget)) {
    const error = new Error("Destino de formulario no válido.");
    (error as Error & { statusCode?: number }).statusCode = 400;
    throw error;
  }

  if (typeof textInput !== "string" || textInput.trim().length === 0) {
    const error = new Error("El texto para el asistente no puede estar vacío.");
    (error as Error & { statusCode?: number }).statusCode = 400;
    throw error;
  }

  const target = targetInput as AiFormTarget;
  const rawResult = await requestParsedForm(target, textInput.trim());
  return sanitizeParsedResult(target, rawResult);
}