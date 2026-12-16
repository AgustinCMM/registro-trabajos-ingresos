import { Router } from "express";
import { parseFormController } from "../controllers/ai.controller";
import { validateUserToken } from "../middlewares/token.middleware";

const router = Router();

// Endpoint autenticado para autocompletar formularios desde texto plano
router.post("/parse-form", validateUserToken, parseFormController);

export default router;