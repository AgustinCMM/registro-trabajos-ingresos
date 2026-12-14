import { Router } from "express";
import { validateUserToken } from "../middlewares/token.middleware";
import {
  createJobController,
  deleteJobController,
  getJobByIdController,
  getJobsController,
  updateJobController,
} from "../controllers/job.controller";

const router = Router();

router.get("/", validateUserToken, getJobsController);
router.get("/:id", validateUserToken, getJobByIdController);
router.post("/", validateUserToken, createJobController);
router.patch("/:id", validateUserToken, updateJobController);
router.delete("/:id", validateUserToken, deleteJobController);

export default router;