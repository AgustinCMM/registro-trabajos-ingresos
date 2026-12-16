import { apiRequest } from './apiClient';

export type AiFormTarget = 'job' | 'workday' | 'payment';

export interface ParsedJobFields {
  title?: string | null;
  type?: 'EVENT' | 'PROJECT' | 'EMPLOYMENT' | 'SERVICE' | null;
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
  status?: 'PENDING' | 'PAID' | 'CANCELLED' | null;
  method?: 'CASH' | 'TRANSFER' | null;
  date?: string | null;
  notes?: string | null;
}

export type ParsedFormFields = ParsedJobFields | ParsedWorkdayFields | ParsedPaymentFields;

// Envía texto plano al backend para extraer campos sugeridos de un formulario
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