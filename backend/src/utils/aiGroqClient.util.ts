// Cliente compartido de Groq y extractor seguro de objetos JSON para respuestas de IA.

import Groq from "groq-sdk";

const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";

// Extrae el primer objeto JSON completo respetando cadenas y secuencias de escape
export function extractJsonObject(rawContent: string): string {
  const start = rawContent.indexOf("{");
  if (start === -1) {
    throw new Error("La respuesta de IA no contiene un JSON válido.");
  }

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < rawContent.length; i += 1) {
    const ch = rawContent[i];

    if (escaped) {
      escaped = false;
      continue;
    }

    if (ch === "\\" && inString) {
      escaped = true;
      continue;
    }

    if (ch === '"') {
      inString = !inString;
      continue;
    }

    if (inString) {
      continue;
    }

    if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        return rawContent.slice(start, i + 1);
      }
    }
  }

  throw new Error("La respuesta de IA devolvió un JSON incompleto.");
}

// Invoca al modelo configurado en Groq y devuelve el objeto JSON parseado
export async function requestGroqJsonCompletion<T>(
  systemPrompt: string,
  userText: string
): Promise<T> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Falta GROQ_API_KEY en el entorno del servidor.");
  }

  const groq = new Groq({ apiKey });
  const completion = await groq.chat.completions.create({
    model: DEFAULT_GROQ_MODEL,
    temperature: 0,
    max_completion_tokens: 8192,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userText },
    ],
  });

  const choice = completion.choices[0];
  if (choice?.finish_reason === "length") {
    throw new Error(
      "La respuesta de IA excedió el límite de longitud. Prueba a dividir la instrucción en menos jornadas."
    );
  }

  const content = choice?.message?.content ?? "";
  const jsonText = extractJsonObject(content);
  return JSON.parse(jsonText) as T;
}
