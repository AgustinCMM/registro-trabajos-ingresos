// Controladores HTTP para Trabajos.

import type { Response } from "express";
import type { AuthRequest } from "../middlewares/token.middleware";
import {
  createJobService,
  deleteJobService,
  getJobDetailService,
  listJobsForDashboardService,
  updateJobService,
} from "../services/job.service";

export async function getJobsController(req: AuthRequest, res: Response) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: "No autenticado" });
  }

  const result = await listJobsForDashboardService(userId);
  return res.status(result.status).json(result);
}

export async function getJobByIdController(req: AuthRequest, res: Response) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: "No autenticado" });
  }

  const result = await getJobDetailService(String(req.params.id), userId);
  return res.status(result.status).json(result);
}

export async function createJobController(req: AuthRequest, res: Response) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: "No autenticado" });
  }

  const result = await createJobService(userId, req.body);
  return res.status(result.status).json(result);
}

export async function updateJobController(req: AuthRequest, res: Response) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: "No autenticado" });
  }

  const result = await updateJobService(String(req.params.id), userId, req.body);
  return res.status(result.status).json(result);
}

export async function deleteJobController(req: AuthRequest, res: Response) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: "No autenticado" });
  }

  const result = await deleteJobService(String(req.params.id), userId);
  return res.status(result.status).json(result);
}