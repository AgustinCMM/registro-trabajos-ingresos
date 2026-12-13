import type { Request, Response } from "express";
import type { AuthRequest } from "../middlewares/token.middleware";
import * as userService from "../services/user.service";

// Controlador para POST /register
export async function registerUserController(req: Request, res: Response) {
  const response = await userService.registerUserService(req);
  res.status(response.status).json(response);
}

// Controlador para POST /login
export async function loginUserController(req: Request, res: Response) {
  const response = await userService.loginUserService(req);
  res.status(response.status).json(response);
}

// Controlador para POST /forgot-password
export async function forgotPasswordController(req: Request, res: Response) {
  const response = await userService.forgotPasswordService(req);
  res.status(response.status).json(response);
}

// Controlador para POST /reset-password
export async function resetPasswordController(req: Request, res: Response) {
  const response = await userService.resetPasswordService(req);
  res.status(response.status).json(response);
}

// Controlador para GET /me
export async function getCurrentUserController(req: AuthRequest, res: Response) {
  const response = await userService.getCurrentUserService(req);
  res.status(response.status).json(response);
}

// Controlador para GET /all
export async function getAllUsersController(req: AuthRequest, res: Response) {
  const response = await userService.getAllUsersService();
  res.status(response.status).json(response);
}

// Controlador para PUT /me
export async function updateUserProfileController(req: AuthRequest, res: Response) {
  const response = await userService.updateUserProfileService(req);
  res.status(response.status).json(response);
}

// Controlador para PATCH /:id/role
export async function updateUserRoleController(req: AuthRequest, res: Response) {
  const response = await userService.updateUserRoleService(req);
  res.status(response.status).json(response);
}

// Controlador para PATCH /:id/status
export async function updateUserStatusController(req: AuthRequest, res: Response) {
  const response = await userService.updateUserStatusService(req);
  res.status(response.status).json(response);
}