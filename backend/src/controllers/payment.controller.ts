// Controladores HTTP para Cobros.

import type { Response } from "express";
import type { AuthRequest } from "../middlewares/token.middleware";
import {
  createPaymentService,
  deletePaymentService,
  listPaymentsService,
  updatePaymentService,
} from "../services/payment.service";

export async function getPaymentsController(req: AuthRequest, res: Response) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: "No autenticado" });
  }

  const jobId = typeof req.query.jobId === "string" ? req.query.jobId : undefined;
  const result = await listPaymentsService(userId, jobId);
  return res.status(result.status).json(result);
}

export async function createPaymentController(req: AuthRequest, res: Response) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: "No autenticado" });
  }

  const result = await createPaymentService(userId, req.body);
  return res.status(result.status).json(result);
}

export async function updatePaymentController(req: AuthRequest, res: Response) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: "No autenticado" });
  }

  const result = await updatePaymentService(String(req.params.id), userId, req.body);
  return res.status(result.status).json(result);
}

export async function deletePaymentController(req: AuthRequest, res: Response) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: "No autenticado" });
  }

  const result = await deletePaymentService(String(req.params.id), userId);
  return res.status(result.status).json(result);
}