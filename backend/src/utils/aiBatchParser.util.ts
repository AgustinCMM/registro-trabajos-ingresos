// Extrae uno o varios trabajos con sus jornadas y cobros desde texto plano usando Groq.

import { requestGroqJsonCompletion } from "./aiGroqClient.util";

export type BatchJobType = "EVENT" | "PROJECT" | "EMPLOYMENT" | "SERVICE";
export type BatchPaymentStatus = "PENDING" | "PAID" | "CANCELLED";
export type BatchPaymentMethod = "CASH" | "TRANSFER";

export interface ParsedBatchWorkday {
  workDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  breakMinutes?: number | null;
  description?: string | null;
}

export interface ParsedBatchPayment {
  amount?: number | null;
  status?: BatchPaymentStatus | null;
  method?: BatchPaymentMethod | null;
  date?: string | null;
  notes?: string | null;
}

export interface ParsedBatchJob {
  title?: string | null;
  type?: BatchJobType | null;
  clientName?: string | null;
  expectedIncome?: number | null;
  hourlyRate?: number | null;
  notes?: string | null;
  workdays?: ParsedBatchWorkday[];
  payments?: ParsedBatchPayment[];
}

export interface ParsedBatchPayload {
  jobs?: ParsedBatchJob[];
}

// Instrucciones concisas para evitar fallos de validación estricta en respuestas largas
function buildBatchSystemPrompt(): string {
  return [
    "Convierte el texto del usuario en un objeto JSON válido con la clave \"jobs\".",
    "Cada elemento de \"jobs\" tiene: title (string|null), type (\"EVENT\"|\"PROJECT\"|\"EMPLOYMENT\"|\"SERVICE\"|null), clientName (string|null), expectedIncome (number|null), hourlyRate (number|null), notes (string|null), workdays (array de { workDate: \"YYYY-MM-DD\"|null, startTime: \"HH:MM\"|null, endTime: \"HH:MM\"|null, breakMinutes: number|null, description: string|null }), payments (array de { amount: number|null, status: \"PENDING\"|\"PAID\"|\"CANCELLED\"|null, method: \"CASH\"|\"TRANSFER\"|null, date: \"YYYY-MM-DD\"|null, notes: string|null }).",
    "Conserva jornadas y cobros aunque estén incompletos usando null en los campos que falten. No inventes datos ni añadas texto fuera del JSON.",
  ].join("\n");
}

// Invoca a Groq para convertir un prompt en texto plano en trabajos con jornadas y cobros
export async function parseBatchWithGroq(text: string): Promise<ParsedBatchPayload> {
  return requestGroqJsonCompletion<ParsedBatchPayload>(buildBatchSystemPrompt(), text);
}