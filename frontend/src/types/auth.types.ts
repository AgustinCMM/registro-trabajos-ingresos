// Datos públicos del usuario que devuelve el backend
export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  role: 'USER' | 'ADMIN';
  isActive?: boolean;
  isProtectedAdmin?: boolean;
  lastLogin?: string | null;
}

// Datos enviados en POST /users/register
export interface RegisterPayload {
  name: string;
  username: string;
  email: string;
  password: string;
}

// Datos enviados en POST /users/login
export interface LoginPayload {
  email: string;
  password: string;
}

// Respuesta esperada del backend al iniciar sesión correctamente
export interface AuthResponse {
  status: number;
  token?: string;
  user?: User;
  message?: string;
}

// Datos opcionales enviados en PUT /users/me
export interface UpdateProfilePayload {
  name?: string;
  username?: string;
  email?: string;
  password?: string;
}

// Respuesta del backend al listar usuarios en administración
export interface UsersListResponse {
  status: number;
  users: User[];
}

// Criterios de ordenación de la tabla de usuarios en administración
export type UserSortField = 'email' | 'username' | 'role' | 'status' | 'lastLogin';
export type SortDirection = 'asc' | 'desc';
