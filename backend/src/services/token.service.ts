import jwt from "jsonwebtoken";
import "dotenv/config";

function getTokenSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    throw new Error("Falta JWT_SECRET en el entorno del servidor");
  }
  return secret;
}

// Firma un token JWT con el payload del usuario (id y role)
export function createToken(userData: { id: string; role: string }) {
  return jwt.sign(userData, getTokenSecret(), { expiresIn: "24h" });
}

// Verifica si un token es válido y devuelve su contenido decodificado
export function validateToken(token: string) {
  return jwt.verify(token, getTokenSecret());
}