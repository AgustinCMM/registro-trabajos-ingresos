// Controladores HTTP para autocompletar formularios y crear lotes desde texto plano.

import type { Response } from "express";
import type { AuthRequest } from "../middlewares/token.middleware";
import {
  applyBatchService,
  parseBatchTextService,
  parseFormTextService,
} from "../services/ai.service";

// Extrae código HTTP de errores propios (statusCode) o del SDK de Groq (status)
function getErrorStatus(error: unknown): number {
  if (typeof error === "object" && error !== null) {
    if ("statusCode" in error && typeof error.statusCode === "number") {
      return error.statusCode;
    }
    if ("status" in error && typeof error.status === "number") {
      return error.status;
    }
  }
  return 500;
}

// Autocompleta campos de un formulario individual a partir de texto plano
export async function parseFormController(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { target, text } = req.body ?? {};
    const fields = await parseFormTextService(target, text);
    res.status(200).json({ fields });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error al procesar el texto con IA.";
    res.status(getErrorStatus(error)).json({ message });
  }
}

// Interpreta uno o varios trabajos con sus jornadas y cobros para previsualización
export async function parseBatchController(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { text } = req.body ?? {};
    const result = await parseBatchTextService(text);
    res.status(200).json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error al interpretar el lote con IA.";
    res.status(getErrorStatus(error)).json({ message });
  }
}

// Persiste el lote revisado de trabajos, jornadas y cobros para el usuario autenticado
export async function applyBatchController(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ message: "Usuario no autenticado." });
      return;
    }

    const { jobs } = req.body ?? {};
    const result = await applyBatchService(userId, jobs);
    res.status(201).json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error al guardar los registros.";
    res.status(getErrorStatus(error)).json({ message });
  }
}