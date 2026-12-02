import type { RegisterPayload, LoginPayload, AuthResponse } from '../types/auth.types';

const API_URL = 'http://localhost:3000/users';

// Envía los datos de registro al backend
export async function registerRequest(data: RegisterPayload): Promise<AuthResponse> {
  const response = await fetch(`${API_URL}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Error al registrar usuario');
  }
  return result;
}

// Envía credenciales al backend, guarda token y usuario en localStorage si tiene éxito
export async function loginRequest(data: LoginPayload): Promise<AuthResponse> {
  const response = await fetch(`${API_URL}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Credenciales inválidas');
  }

  // Mantiene sesión en el navegador
  if (result.token && result.user) {
    localStorage.setItem('token', result.token);
    localStorage.setItem('user', JSON.stringify(result.user));
  }

  return result;
}

// Cierra sesión limpiando el almacenamiento local
export function logoutRequest(): void {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}