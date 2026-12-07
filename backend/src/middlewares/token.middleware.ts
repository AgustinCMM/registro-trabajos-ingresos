import type { Request, Response, NextFunction } from "express";
import { validateToken } from "../services/token.service";

// Extiende la interfaz Request para que TypeScript reconozca req.user
export interface AuthRequest extends Request {
  user?: {
    id: string;
    role: "USER" | "ADMIN";
  };
}

export function validateUserToken(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  // Comprueba que llega el header "Bearer <token>"
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ message: "Acceso denegado. Token no proporcionado" });
    return;
  }

  const token = authHeader.split(" ")[1];

  // Evita pasar undefined a validateToken (ts 2345)
  if (!token) {
    res.status(401).json({ message: "Token malformado" });
    return;
  }

  try {
    // Verifica firma y expiración usando la capa de servicios
    const decoded = validateToken(token) as { id: string; role: "USER" | "ADMIN" };
    req.user = decoded; // Guarda id y role en la petición para las siguientes capas
    next();
  } catch (error) {
    res.status(401).json({ message: "Token inválido o expirado" });
  }
}