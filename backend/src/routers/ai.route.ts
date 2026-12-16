// Rutas protegidas del asistente de IA.

import { Router } from "express";
import { validateUserToken } from "../middlewares/token.middleware";
import {
  applyBatchController,
  parseBatchController,
  parseFormController,
} from "../controllers/ai.controller";

const router = Router();

router.post("/parse-form", validateUserToken, parseFormController);
router.post("/parse-batch", validateUserToken, parseBatchController);
router.post("/apply-batch", validateUserToken, applyBatchController);

export default router;