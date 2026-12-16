// Funciones HTTP del asistente de IA para autocompletado y creación en lote.

import { apiRequest } from './apiClient';

export type AiFormTarget = 'job' | 'workday' | 'payment';
export type BatchJobType = 'EVENT' | 'PROJECT' | 'EMPLOYMENT' | 'SERVICE';
export type BatchPaymentStatus = 'PENDING' | 'PAID' | 'CANCELLED';
export type BatchPaymentMethod = 'CASH' | 'TRANSFER';

export interface ParsedJobFields {
  title?: string | null;
  type?: BatchJobType | null;
  clientName?: string | null;
  expectedIncome?: number | null;
  hourlyRate?: number | null;
  notes?: string | null;
}

export interface ParsedWorkdayFields {
  workDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  breakMinutes?: number | null;
  description?: string | null;
}

export interface ParsedPaymentFields {
  amount?: number | null;
  status?: BatchPaymentStatus | null;
  method?: BatchPaymentMethod | null;
  date?: string | null;
  notes?: string | null;
}

export type ParsedFormFields = ParsedJobFields | ParsedWorkdayFields | ParsedPaymentFields;

export interface BatchWorkdayDraft {
  workDate: string | null;
  startTime: string | null;
  endTime: string | null;
  breakMinutes: number;
  description: string | null;
}

export interface BatchPaymentDraft {
  amount: number | null;
  status: BatchPaymentStatus;
  method: BatchPaymentMethod | null;
  date: string | null;
  notes: string | null;
}

export interface BatchJobDraft {
  title: string;
  type: BatchJobType;
  clientName: string | null;
  expectedIncome: number | null;
  hourlyRate: number | null;
  notes: string | null;
  workdays: BatchWorkdayDraft[];
  payments: BatchPaymentDraft[];
}

export interface ApplyBatchResponse {
  createdCount: number;
  jobs: Array<{ id: string; title: string; detailPath?: string }>;
}

// Envía texto plano al backend para autocompletar un formulario individual
export async function parseFormWithAiService<T extends ParsedFormFields>(
  target: AiFormTarget,
  text: string
): Promise<T> {
  const data = await apiRequest<{ fields?: T }>('/ai/parse-form', {
    method: 'POST',
    body: JSON.stringify({ target, text }),
  });

  return (data.fields ?? {}) as T;
}

// Interpreta texto plano en uno o varios trabajos con sus jornadas y cobros
export async function parseBatchWithAiService(text: string): Promise<BatchJobDraft[]> {
  const data = await apiRequest<{ jobs?: BatchJobDraft[] }>('/ai/parse-batch', {
    method: 'POST',
    body: JSON.stringify({ text }),
  });

  return data.jobs ?? [];
}

// Calcula el desfase horario local (en minutos respecto a UTC) para preservar la hora del usuario
function getLocalTimezoneOffsetMinutes(dateStr: string | null, timeStr?: string | null): number {
  if (dateStr) {
    const timePart = timeStr ?? '12:00';
    const localDate = new Date(`${dateStr}T${timePart}:00`);
    if (!Number.isNaN(localDate.getTime())) {
      return localDate.getTimezoneOffset();
    }
  }
  return new Date().getTimezoneOffset();
}

// Guarda el lote de trabajos, jornadas y cobros revisado por el usuario
export async function applyBatchWithAiService(jobs: BatchJobDraft[]): Promise<ApplyBatchResponse> {
  const payloadJobs = jobs.map((job) => ({
    ...job,
    workdays: job.workdays.map((workday) => ({
      ...workday,
      timezoneOffsetMinutes: getLocalTimezoneOffsetMinutes(workday.workDate, workday.startTime),
    })),
    payments: job.payments.map((payment) => ({
      ...payment,
      timezoneOffsetMinutes: getLocalTimezoneOffsetMinutes(payment.date),
    })),
  }));

  return apiRequest<ApplyBatchResponse>('/ai/apply-batch', {
    method: 'POST',
    body: JSON.stringify({ jobs: payloadJobs }),
  });
}