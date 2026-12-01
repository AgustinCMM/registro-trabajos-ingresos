import type { Request, Response } from "express";
import * as userService from "../services/user.service";

// Controlador para POST
export async function registerUserController(req: Request, res: Response) {
  const response = await userService.registerUserService(req);
  res.status(response.status).json(response);
}

// Controlador para POST
export async function loginUserController(req: Request, res: Response) {
  const response = await userService.loginUserService(req);
  res.status(response.status).json(response);
}