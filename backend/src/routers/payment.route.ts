import { Router } from "express";
import { validateUserToken } from "../middlewares/token.middleware";
import {
  createPaymentController,
  deletePaymentController,
  getPaymentsController,
  updatePaymentController,
} from "../controllers/payment.controller";

const router = Router();

router.get("/", validateUserToken, getPaymentsController);
router.post("/", validateUserToken, createPaymentController);
router.patch("/:id", validateUserToken, updatePaymentController);
router.delete("/:id", validateUserToken, deletePaymentController);

export default router;