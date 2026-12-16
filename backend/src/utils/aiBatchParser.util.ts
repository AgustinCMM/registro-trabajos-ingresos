// Extrae uno o varios trabajos con sus jornadas y cobros desde texto plano usando Groq.

import Groq from "groq-sdk";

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

// Construye las instrucciones para extraer múltiples trabajos con jornadas y cobros
function buildBatchSystemPrompt(): string {
  return [
    "Eres un extractor estructurado para Rendimium. Devuelve ÚNICAMENTE un objeto JSON válido sin markdown ni texto adicional.",
    "Estructura esperada: { \"jobs\": [ { \"title\": string|null, \"type\": \"EVENT\"|\"PROJECT\"|\"EMPLOYMENT\"|\"SERVICE\"|null, \"clientName\": string|null, \"expectedIncome\": number|null, \"hourlyRate\": number|null, \"notes\": string|null, \"workdays\": [ { \"workDate\": \"YYYY-MM-DD\"|null, \"startTime\": \"HH:MM\"|null, \"endTime\": \"HH:MM\"|null, \"breakMinutes\": number|null, \"description\": string|null } ], \"payments\": [ { \"amount\": number|null, \"status\": \"PENDING\"|\"PAID\"|\"CANCELLED\"|null, \"method\": \"CASH\"|\"TRANSFER\"|null, \"date\": \"YYYY-MM-DD\"|null, \"notes\": string|null } ] } ] }.",
    "Conserva cada jornada y cada cobro mencionado aunque estén incompletos (por ejemplo sin fecha, sin horas o sin importe), usando null en los campos ausentes o ambiguos.",
    "No inventes datos que no aparezcan en el texto.",
  ].join(" ");
}

// Aísla el objeto JSON si el modelo incluye texto introductorio o de cierre
function extractJsonObject(rawContent: string): string {
  const trimmed = rawContent.trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("La respuesta de IA no contiene un JSON válido.");
  }
  return trimmed.slice(start, end + 1);
}

// Invoca a Groq para convertir un prompt en texto plano en trabajos con jornadas y cobros
export async function parseBatchWithGroq(text: string): Promise<ParsedBatchPayload> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("Falta GROQ_API_KEY en el entorno del servidor.");
  }

  const groq = new Groq({ apiKey });
  const completion = await groq.chat.completions.create({
    model: "openai/gpt-oss-20b",
    temperature: 0,
    messages: [
      { role: "system", content: buildBatchSystemPrompt() },
      { role: "user", content: text },
    ],
  });

  const content = completion.choices[0]?.message?.content ?? "";
  const jsonText = extractJsonObject(content);
  return JSON.parse(jsonText) as ParsedBatchPayload;
}