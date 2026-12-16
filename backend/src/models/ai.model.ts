import { parseFormWithGroq, type AiFormTarget, type ParsedFormResult } from "../utils/aiFormParser.util";

// Delega la interpretación del texto plano hacia la utilidad de Groq
export async function requestParsedForm(target: AiFormTarget, text: string): Promise<ParsedFormResult> {
  return parseFormWithGroq(target, text);
}