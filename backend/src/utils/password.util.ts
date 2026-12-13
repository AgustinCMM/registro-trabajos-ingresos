// Longitud mínima exigida para las contraseñas en toda la aplicación
export const MIN_PASSWORD_LENGTH = 8;

// Valida que la contraseña sea un texto no vacío con la longitud mínima requerida
export function getPasswordValidationError(password: unknown): string | null {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`;
  }

  return null;
}
