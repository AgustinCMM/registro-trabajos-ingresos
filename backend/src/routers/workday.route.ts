import { Router } from "express";
import { validateUserToken } from "../middlewares/token.middleware";
import {
  createWorkdayController,
  deleteWorkdayController,
  getWorkdaysController,
  updateWorkdayController,
} from "../controllers/workday.controller";

const router = Router();

router.get("/", validateUserToken, getWorkdaysController);
router.post("/", validateUserToken, createWorkdayController);
router.patch("/:id", validateUserToken, updateWorkdayController);
router.delete("/:id", validateUserToken, deleteWorkdayController);

export default router;