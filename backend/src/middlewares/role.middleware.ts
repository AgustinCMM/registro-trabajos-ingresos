import type { Response, NextFunction } from "express";
import type { AuthRequest } from "./token.middleware.js";

// Middleware parametrizable: permite exigir uno o varios roles (ej. checkRole(["ADMIN"]))
export function checkRole(allowedRoles: Array<"USER" | "ADMIN">) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    // Si no pasó por validateUserToken o no tiene el rol exigido, bloquea
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      res.status(403).json({ message: "No tienes permisos para realizar esta acción" });
      return;
    }

    next();
  };
}