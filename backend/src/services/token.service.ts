import jwt from "jsonwebtoken";
import "dotenv/config";

const tokenKey = process.env.JWT_SECRET as string;

// Firma un token JWT con el payload del usuario (id y role)
export function createToken(userData: { id: string; role: string }) {
  return jwt.sign(userData, tokenKey, { expiresIn: "24h" });
}

// Verifica si un token es válido y devuelve su contenido decodificado
export function validateToken(token: string) {
  return jwt.verify(token, tokenKey);
}