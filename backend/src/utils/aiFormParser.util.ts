import { requestGroqJsonCompletion } from "./aiGroqClient.util";

export type AiFormTarget = "job" | "workday" | "payment";

export interface ParsedJobForm {
  title?: string | null;
  type?: "EVENT" | "PROJECT" | "EMPLOYMENT" | "SERVICE" | null;
  clientName?: string | null;
  expectedIncome?: number | null;
  hourlyRate?: number | null;
  notes?: string | null;
}

export interface ParsedWorkdayForm {
  workDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  breakMinutes?: number | null;
  description?: string | null;
}

export interface ParsedPaymentForm {
  amount?: number | null;
  status?: "PENDING" | "PAID" | "CANCELLED" | null;
  method?: "CASH" | "TRANSFER" | null;
  date?: string | null;
  notes?: string | null;
}

export type ParsedFormResult = ParsedJobForm | ParsedWorkdayForm | ParsedPaymentForm;

// Construye el prompt del sistema según el formulario a autocompletar
function buildSystemPrompt(target: AiFormTarget): string {
  if (target === "job") {
    return [
      "Eres un parser de formularios para Rendimium. Devuelve ÚNICAMENTE un objeto JSON válido sin markdown ni texto extra.",
      "Campos permitidos: title (string|null), type ('EVENT'|'PROJECT'|'EMPLOYMENT'|'SERVICE'|null), clientName (string|null), expectedIncome (number|null), hourlyRate (number|null), notes (string|null).",
      "Usa null en cualquier campo no mencionado o ambiguo.",
    ].join(" ");
  }

  if (target === "workday") {
    return [
      "Eres un parser de formularios para Rendimium. Devuelve ÚNICAMENTE un objeto JSON válido sin markdown ni texto extra.",
      "Campos permitidos: workDate ('YYYY-MM-DD'|null), startTime ('HH:MM'|null), endTime ('HH:MM'|null), breakMinutes (number|null), description (string|null).",
      "Si se indica descanso en minutos, devuélvelo como entero >= 0; si no, null. Usa null cuando falte información.",
    ].join(" ");
  }

  return [
    "Eres un parser de formularios para Rendimium. Devuelve ÚNICAMENTE un objeto JSON válido sin markdown ni texto extra.",
    "Campos permitidos: amount (number|null), status ('PENDING'|'PAID'|'CANCELLED'|null), method ('CASH'|'TRANSFER'|null), date ('YYYY-MM-DD'|null), notes (string|null).",
    "Usa null en cualquier campo no mencionado o ambiguo.",
  ].join(" ");
}

// Invoca Groq para convertir texto plano en campos estructurados del formulario
export async function parseFormWithGroq(target: AiFormTarget, text: string): Promise<ParsedFormResult> {
  return requestGroqJsonCompletion<ParsedFormResult>(buildSystemPrompt(target), text);
}