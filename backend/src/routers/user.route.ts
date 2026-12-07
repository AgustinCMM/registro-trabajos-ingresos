import express from "express";
import {
  registerUserController,
  loginUserController,
  getCurrentUserController,
  updateUserProfileController,
  getAllUsersController,
} from "../controllers/user.controller";
import { validateUserToken } from "../middlewares/token.middleware";
import { checkRole } from "../middlewares/role.middleware";

const router = express.Router();

// Rutas públicas de autenticación
router.post("/register", registerUserController);
router.post("/login", loginUserController);

// Rutas protegidas por token y/o rol
router.get("/me", validateUserToken, getCurrentUserController);
router.put("/me", validateUserToken, updateUserProfileController);
router.get("/all", validateUserToken, checkRole(["ADMIN"]), getAllUsersController);

export default router;