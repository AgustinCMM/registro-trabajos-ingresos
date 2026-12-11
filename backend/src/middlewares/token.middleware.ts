import type { Request, Response, NextFunction } from "express";
import { validateToken } from "../services/token.service";
import { getAuthenticatedUserService } from "../services/user.service";

// Extiende la interfaz Request para que TypeScript reconozca req.user
export interface AuthRequest extends Request {
  user?: {
    id: string;
    role: "USER" | "ADMIN";
  };
}

export async function validateUserToken(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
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

  let decoded: unknown;
  try {
    decoded = validateToken(token);
  } catch {
    res.status(401).json({ message: "Token inválido o expirado" });
    return;
  }

  if (
    !decoded ||
    typeof decoded !== "object" ||
    !("id" in decoded) ||
    typeof decoded.id !== "string"
  ) {
    res.status(401).json({ message: "Token inválido o malformado" });
    return;
  }

  try {
    // Usa el estado y rol actuales de la base de datos, no los claims del JWT
    const currentUser = await getAuthenticatedUserService(decoded.id);
    if (!currentUser) {
      res.status(401).json({ message: "La cuenta no existe o está inactiva" });
      return;
    }

    req.user = currentUser;
    next();
  } catch {
    res.status(500).json({ message: "No se pudo validar el estado de la cuenta" });
  }
}
