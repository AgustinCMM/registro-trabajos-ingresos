import type { Response } from "express";
import type { AuthRequest } from "../middlewares/token.middleware";
import { parseFormTextService } from "../services/ai.service";

// Controlador HTTP para parsear texto plano en campos de formulario
export async function parseFormController(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { target, text } = req.body ?? {};
    const fields = await parseFormTextService(target, text);
    res.status(200).json({ fields });
  } catch (error) {
    const statusCode =
      typeof error === "object" && error !== null && "statusCode" in error && typeof error.statusCode === "number"
        ? error.statusCode
        : 500;
    const message = error instanceof Error ? error.message : "Error al procesar el texto con IA.";
    res.status(statusCode).json({ message });
  }
}