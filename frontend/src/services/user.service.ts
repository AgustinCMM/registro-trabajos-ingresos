import { apiRequest } from './apiClient';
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

// Envía los datos de registro al backend
export async function registerRequest(data: RegisterPayload): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/users/register', {
    method: 'POST',
    auth: false,
    body: JSON.stringify(data),
  });
}

// Envía credenciales al backend y guarda únicamente el token en localStorage
export async function loginRequest(data: LoginPayload): Promise<AuthResponse> {
  const result = await apiRequest<AuthResponse>('/users/login', {
    method: 'POST',
    auth: false,
    body: JSON.stringify(data),
  });

  // Mantiene sesión en el navegador solo con el token firmado (sin exponer rol en localStorage)
  if (result.token) {
    localStorage.setItem('token', result.token);
  }

  return result;
}

// Consulta al backend los datos reales del usuario autenticado
export async function getCurrentUserRequest(): Promise<User> {
  const result = await apiRequest<{ user: User }>('/users/me', {
    method: 'GET',
  });
  return result.user;
}

// Cierra sesión limpiando el almacenamiento local
export function logoutRequest(): void {
  localStorage.removeItem('token');
}

// Envía los cambios del perfil al backend protegido con token
export async function updateProfileRequest(data: UpdateProfilePayload): Promise<User> {
  const result = await apiRequest<{ user: User }>('/users/me', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  return result.user;
}

// Solicita el envío del correo de recuperación de contraseña
export async function forgotPasswordRequest(
  data: ForgotPasswordPayload
): Promise<ForgotPasswordResponse> {
  return apiRequest<ForgotPasswordResponse>('/users/forgot-password', {
    method: 'POST',
    auth: false,
    body: JSON.stringify(data),
  });
}

// Restablece la contraseña usando el token recibido por correo
export async function resetPasswordRequest(
  data: ResetPasswordPayload
): Promise<ResetPasswordResponse> {
  return apiRequest<ResetPasswordResponse>('/users/reset-password', {
    method: 'POST',
    auth: false,
    body: JSON.stringify(data),
  });
}

// Obtiene todos los usuarios (requiere rol ADMIN en el backend)
export async function getAllUsersRequest(): Promise<User[]> {
  const result = await apiRequest<{ users: User[] }>('/users/all', {
    method: 'GET',
  });
  return result.users;
}

// Actualiza el rol de un usuario en el backend (requiere rol ADMIN)
export async function updateUserRoleRequest(
  userId: string,
  role: 'USER' | 'ADMIN'
): Promise<User> {
  const result = await apiRequest<{ user: User }>(`/users/${userId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
  return result.user;
}

// Activa o desactiva un usuario en el backend (requiere rol ADMIN)
export async function updateUserStatusRequest(
  userId: string,
  isActive: boolean
): Promise<User> {
  const result = await apiRequest<{ user: User }>(`/users/${userId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
  return result.user;
}