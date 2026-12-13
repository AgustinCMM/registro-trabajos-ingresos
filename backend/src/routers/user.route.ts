import express from "express";
import {
  registerUserController,
  loginUserController,
  forgotPasswordController,
  resetPasswordController,
  getCurrentUserController,
  updateUserProfileController,
  getAllUsersController,
  updateUserRoleController,
  updateUserStatusController,
} from "../controllers/user.controller";
import { validateUserToken } from "../middlewares/token.middleware";
import { checkRole } from "../middlewares/role.middleware";

const router = express.Router();

// Rutas públicas de autenticación
router.post("/register", registerUserController);
router.post("/login", loginUserController);
router.post("/forgot-password", forgotPasswordController);
router.post("/reset-password", resetPasswordController);

// Rutas protegidas de usuario autenticado
router.get("/me", validateUserToken, getCurrentUserController);
router.put("/me", validateUserToken, updateUserProfileController);

// Rutas protegidas exclusivas para rol ADMIN
router.get("/all", validateUserToken, checkRole(["ADMIN"]), getAllUsersController);
router.patch("/:id/role", validateUserToken, checkRole(["ADMIN"]), updateUserRoleController);
router.patch("/:id/status", validateUserToken, checkRole(["ADMIN"]), updateUserStatusController);

export default router;