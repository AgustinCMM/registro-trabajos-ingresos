import type {
  RegisterPayload,
  LoginPayload,
  AuthResponse,
  User,
  UpdateProfilePayload,
  ForgotPasswordPayload,
  ForgotPasswordResponse,
  ResetPasswordPayload,
  ResetPasswordResponse,
} from '../types/auth.types';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000')
  .trim()
  .replace(/\/$/, '');

// Envía los datos de registro al backend
export async function registerRequest(data: RegisterPayload): Promise<AuthResponse> {
  const response = await fetch(`${API_URL}/users/register`, {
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

// Envía credenciales al backend y guarda únicamente el token en localStorage
export async function loginRequest(data: LoginPayload): Promise<AuthResponse> {
  const response = await fetch(`${API_URL}/users/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Credenciales inválidas');
  }

  // Mantiene sesión en el navegador solo con el token firmado (sin exponer rol en localStorage)
  if (result.token) {
    localStorage.setItem('token', result.token);
  }

  return result;
}

// Consulta al backend los datos reales del usuario autenticado
export async function getCurrentUserRequest(): Promise<User> {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_URL}/users/me`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Sesión inválida');
  }

  return result.user;
}

// Cierra sesión limpiando el almacenamiento local
export function logoutRequest(): void {
  localStorage.removeItem('token');
}

// Envía los cambios del perfil al backend protegido con token
export async function updateProfileRequest(data: UpdateProfilePayload): Promise<User> {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_URL}/users/me`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Error al actualizar el perfil');
  }

  return result.user;
}

// Solicita el envío del correo de recuperación de contraseña
export async function forgotPasswordRequest(
  data: ForgotPasswordPayload
): Promise<ForgotPasswordResponse> {
  const response = await fetch(`${API_URL}/users/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Error al solicitar la recuperación de contraseña');
  }

  return result;
}

// Restablece la contraseña usando el token recibido por correo
export async function resetPasswordRequest(
  data: ResetPasswordPayload
): Promise<ResetPasswordResponse> {
  const response = await fetch(`${API_URL}/users/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Error al restablecer la contraseña');
  }

  return result;
}

// Obtiene todos los usuarios (requiere rol ADMIN en el backend)
export async function getAllUsersRequest(): Promise<User[]> {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_URL}/users/all`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Error al obtener usuarios');
  }

  return result.users;
}

// Actualiza el rol de un usuario en el backend (requiere rol ADMIN)
export async function updateUserRoleRequest(
  userId: string,
  role: 'USER' | 'ADMIN'
): Promise<User> {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_URL}/users/${userId}/role`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ role }),
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Error al cambiar el rol');
  }

  return result.user;
}

// Activa o desactiva un usuario en el backend (requiere rol ADMIN)
export async function updateUserStatusRequest(
  userId: string,
  isActive: boolean
): Promise<User> {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_URL}/users/${userId}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ isActive }),
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Error al actualizar el estado');
  }

  return result.user;
}