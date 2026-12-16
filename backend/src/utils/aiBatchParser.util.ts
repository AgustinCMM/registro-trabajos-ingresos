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

const MONTH_NAMES: Record<string, number> = {
  enero: 0,
  febrero: 1,
  marzo: 2,
  abril: 3,
  mayo: 4,
  junio: 5,
  julio: 6,
  agosto: 7,
  septiembre: 8,
  setiembre: 8,
  octubre: 9,
  noviembre: 10,
  diciembre: 11,
};

const WEEKDAY_NAMES = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
];

// Genera una mapa de fechas reales (YYYY-MM-DD -> día de la semana) para evitar errores de calendario en el LLM
function buildCalendarReference(userText: string, referenceDate = new Date()): string {
  const lower = userText.toLowerCase();
  const targetMonths = new Set<string>();

  const currentYear = referenceDate.getFullYear();
  const currentMonth = referenceDate.getMonth();

  // Incluye mes actual y siguiente por defecto
  targetMonths.add(`${currentYear}-${currentMonth}`);
  const nextMonthDate = new Date(currentYear, currentMonth + 1, 1);
  targetMonths.add(`${nextMonthDate.getFullYear()}-${nextMonthDate.getMonth()}`);

  // Detecta menciones explícitas de meses y años en el texto (ej: "diciembre 2026")
  const yearMatch = lower.match(/\b(20\d{2})\b/);
  const explicitYear = yearMatch ? Number(yearMatch[1]) : currentYear;

  for (const [name, monthIndex] of Object.entries(MONTH_NAMES)) {
    if (lower.includes(name)) {
      targetMonths.add(`${explicitYear}-${monthIndex}`);
    }
  }

  const lines: string[] = [];

  for (const key of targetMonths) {
    const [yearStr, monthStr] = key.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const monthDays: string[] = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const yyyy = date.getFullYear();
      const mm = String(date.getMonth() + 1).padStart(2, "0");
      const dd = String(date.getDate()).padStart(2, "0");
      const weekday = WEEKDAY_NAMES[date.getDay()];
      monthDays.push(`${yyyy}-${mm}-${dd} (${weekday})`);
    }
    lines.push(monthDays.join(", "));
  }

  return lines.join("\n");
}

function buildBatchSystemPrompt(userText: string, referenceDate = new Date()): string {
  const todayIso = referenceDate.toISOString().slice(0, 10);
  const calendarRef = buildCalendarReference(userText, referenceDate);

  return [
    "Eres un extractor estructurado de trabajos, jornadas y cobros. Devuelve ÚNICAMENTE un objeto JSON válido con la clave \"jobs\", sin markdown ni texto adicional.",
    `Fecha actual de referencia: ${todayIso}.`,
    "Esquema obligatorio:",
    "{",
    '  "jobs": [',
    "    {",
    '      "title": string | null,',
    '      "type": "EVENT" | "PROJECT" | "EMPLOYMENT" | "SERVICE" | null,',
    '      "clientName": string | null,',
    '      "expectedIncome": number | null,',
    '      "hourlyRate": number | null,',
    '      "notes": string | null,',
    '      "workdays": [',
    '        { "workDate": "YYYY-MM-DD" | null, "startTime": "HH:MM" | null, "endTime": "HH:MM" | null, "breakMinutes": number | null, "description": string | null }',
    "      ],",
    '      "payments": [',
    '        { "amount": number | null, "status": "PENDING" | "PAID" | "CANCELLED" | null, "method": "CASH" | "TRANSFER" | null, "date": "YYYY-MM-DD" | null, "notes": string | null }',
    "      ]",
    "    }",
    "  ]",
    "}",
    "Reglas de interpretación:",
    "- Mapeo de type: asalariado/nómina/fijo -> \"EMPLOYMENT\"; evento/bolo/feria -> \"EVENT\"; proyecto/entrega -> \"PROJECT\"; servicio/mantenimiento/asesoría -> \"SERVICE\".",
    "- Mapeo de status en payments: cobrado/pagado/recibido -> \"PAID\"; pendiente/por cobrar -> \"PENDING\"; cancelado -> \"CANCELLED\".",
    "- Mapeo de method en payments: efectivo/metálico -> \"CASH\"; transferencia/banco/bizum -> \"TRANSFER\".",
    "- Horas en formato 24h \"HH:MM\" (ej. \"8:30\" -> \"08:30\", \"4 de la tarde\" -> \"16:00\").",
    "- Patrones recurrentes y rangos: si el usuario pide jornadas repetidas por días de la semana o rangos (ej. \"todos los jueves y viernes de diciembre 2026\", \"del 1 al 15\"), expande CADA día correspondiente como un objeto individual en \"workdays\" ordenado cronológicamente usando el calendario exacto proporcionado abajo.",
    "- Conserva jornadas y cobros aunque estén incompletos usando null en los campos que falten. No inventes importes, descansos ni datos no mencionados.",
    "Calendario exacto para resolver días de la semana:",
    calendarRef,
  ].join("\n");
}

// Invoca a Groq para convertir un prompt en texto plano en trabajos con jornadas y cobros
export async function parseBatchWithGroq(text: string): Promise<ParsedBatchPayload> {
  return requestGroqJsonCompletion<ParsedBatchPayload>(buildBatchSystemPrompt(text), text);
}
