import express from "express";
import {
  registerUserController,
  loginUserController,
} from "../controllers/user.controller";

const router = express.Router();

// Rutas públicas de autenticación
router.post("/register", registerUserController);
router.post("/login", loginUserController);

export default router;