// Controladores HTTP para Jornadas.

import type { Response } from "express";
import type { AuthRequest } from "../middlewares/token.middleware";
import {
  createWorkdayService,
  deleteWorkdayService,
  listWorkdaysService,
  updateWorkdayService,
} from "../services/workday.service";

export async function getWorkdaysController(req: AuthRequest, res: Response) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: "No autenticado" });
  }

  const jobId = typeof req.query.jobId === "string" ? req.query.jobId : undefined;
  const result = await listWorkdaysService(userId, jobId);
  return res.status(result.status).json(result);
}

export async function createWorkdayController(req: AuthRequest, res: Response) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: "No autenticado" });
  }

  const result = await createWorkdayService(userId, req.body);
  return res.status(result.status).json(result);
}

export async function updateWorkdayController(req: AuthRequest, res: Response) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: "No autenticado" });
  }

  const result = await updateWorkdayService(String(req.params.id), userId, req.body);
  return res.status(result.status).json(result);
}

export async function deleteWorkdayController(req: AuthRequest, res: Response) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: "No autenticado" });
  }

  const result = await deleteWorkdayService(String(req.params.id), userId);
  return res.status(result.status).json(result);
}