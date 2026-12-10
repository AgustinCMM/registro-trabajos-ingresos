import type { Request } from "express";
import bcrypt from "bcryptjs";
import * as userModel from "../models/user.model";
import { createToken } from "./token.service";
import type { AuthRequest } from "../middlewares/token.middleware";

// Limpia y valida que el ID de ruta sea un string no vacío
function parseUserId(rawId: unknown): string | null {
  if (typeof rawId !== "string") return null;
  const trimmed = rawId.trim();
  return trimmed.length > 0 ? trimmed : null;
}

// Detecta violaciones de restricción UNIQUE en PostgreSQL (código 23505)
function isUniqueConstraintError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as { code?: string; sqlState?: string };
  return record.code === "23505" || record.sqlState === "23505";
}

// Normaliza el objeto de usuario devuelto en endpoints de administración
function formatAdminUser(user: {
  id: string;
  name: string;
  username: string;
  email: string;
  role: string;
  isActive?: boolean;
  lastLogin?: Date | string | null;
}) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role,
    isActive: user.isActive ?? true,
    lastLogin: user.lastLogin ?? null,
  };
}

// Comprueba si existe al menos otro administrador activo distinto al usuario indicado
async function hasOtherActiveAdmin(excludedUserId: string): Promise<boolean> {
  const users = await userModel.getAllUsersModel();
  return users.some(
    (u) =>
      u.id !== excludedUserId &&
      u.role === "ADMIN" &&
      (u.isActive ?? true)
  );
}

// Lógica para registrar un usuario
export async function registerUserService(req: Request) {
  const { name, username, email, password } = req.body;

  if (!name || !username || !email || !password) {
    return {
      status: 400,
      message: "Todos los campos son obligatorios",
    };
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await userModel.registerUserModel(
      name,
      username,
      email,
      hashedPassword
    );

    return {
      status: 201,
      message: "Usuario registrado correctamente",
      user: {
        id: newUser.id,
        name: newUser.name,
        username: newUser.username,
        email: newUser.email,
      },
    };
  } catch (e: unknown) {
    if (isUniqueConstraintError(e)) {
      return {
        status: 409,
        message: "El correo o el nombre de usuario ya están registrados",
      };
    }

    return {
      status: 400,
      message: "Error al crear usuario",
    };
  }
}

// Lógica para iniciar sesión
export async function loginUserService(req: Request) {
  const { email, password } = req.body;

  if (!email || !password) {
    return { status: 400, message: "Email y contraseña obligatorios" };
  }

  try {
    const userData = await userModel.getUserByEmailModel(email);

    if (!userData || !userData.isActive) {
      return { status: 401, message: "Credenciales inválidas" };
    }

    const isPasswordValid = await bcrypt.compare(password, userData.password);
    if (!isPasswordValid) {
      return { status: 401, message: "Credenciales inválidas" };
    }

    await userModel.updateLastLoginModel(userData.id);

    const token = createToken({
      id: userData.id,
      role: userData.role,
    });

    return {
      status: 200,
      token,
    };
  } catch {
    return { status: 500, message: "Error interno del servidor al iniciar sesión" };
  }
}

// Obtiene el perfil actualizado del usuario autenticado desde el backend
export async function getCurrentUserService(req: AuthRequest) {
  try {
    if (!req.user?.id) {
      return { status: 401, message: "No autorizado" };
    }

    const user = await userModel.getUserByIdModel(req.user.id);

    if (!user || !user.isActive) {
      return { status: 404, message: "Usuario no encontrado o inactivo" };
    }

    return {
      status: 200,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    };
  } catch {
    return { status: 500, message: "Error al obtener el perfil de usuario" };
  }
}

// Obtiene todos los usuarios (solo accesible para rol ADMIN)
export async function getAllUsersService() {
  try {
    const users = await userModel.getAllUsersModel();
    const safeUsers = users.map(({ password, ...rest }) => rest);

    return {
      status: 200,
      users: safeUsers,
    };
  } catch {
    return { status: 500, message: "Error al obtener los usuarios" };
  }
}

// Actualiza los datos del perfil del usuario autenticado
export async function updateUserProfileService(req: AuthRequest) {
  try {
    if (!req.user?.id) {
      return { status: 401, message: "No autorizado" };
    }

    const { name, username, email, password } = req.body;

    const dataToUpdate: {
      name?: string;
      username?: string;
      email?: string;
      password?: string;
    } = {};

    if (name && name.trim() !== "") dataToUpdate.name = name.trim();
    if (username && username.trim() !== "") dataToUpdate.username = username.trim();
    if (email && email.trim() !== "") dataToUpdate.email = email.trim();

    if (password && password.trim() !== "") {
      if (password.length < 6) {
        return { status: 400, message: "La contraseña debe tener al menos 6 caracteres" };
      }
      dataToUpdate.password = await bcrypt.hash(password, 10);
    }

    if (Object.keys(dataToUpdate).length === 0) {
      return { status: 400, message: "No se enviaron datos válidos para actualizar" };
    }

    await userModel.updateUserProfileModel(req.user.id, dataToUpdate);

    const updatedUser = await userModel.getUserByIdModel(req.user.id);

    if (!updatedUser) {
      return { status: 404, message: "Usuario no encontrado" };
    }

    return {
      status: 200,
      message: "Perfil actualizado correctamente",
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        username: updatedUser.username,
        email: updatedUser.email,
        role: updatedUser.role,
      },
    };
  } catch (e: unknown) {
    if (isUniqueConstraintError(e)) {
      return {
        status: 409,
        message: "El correo o el nombre de usuario ya está en uso por otro usuario",
      };
    }

    return { status: 500, message: "Error interno al actualizar el perfil" };
  }
}

// Actualiza el rol de un usuario desde la vista de administración
export async function updateUserRoleService(req: AuthRequest) {
  try {
    const id = parseUserId(req.params.id);
    const { role } = req.body;

    if (!id) {
      return { status: 400, message: "ID de usuario obligatorio" };
    }

    if (role !== "USER" && role !== "ADMIN") {
      return { status: 400, message: "Rol inválido. Debe ser USER o ADMIN" };
    }

    // Impide que un usuario autenticado se quite su propio rol ADMIN
    if (req.user?.id === id && role !== "ADMIN") {
      return { status: 400, message: "No puedes quitar tu propio rol de administrador" };
    }

    const targetUser = await userModel.getUserByIdModel(id);
    if (!targetUser) {
      return { status: 404, message: "Usuario no encontrado" };
    }

    // Evita degradar al último administrador activo del sistema
    if (targetUser.role === "ADMIN" && role !== "ADMIN") {
      const hasOtherAdmin = await hasOtherActiveAdmin(id);
      if (!hasOtherAdmin) {
        return {
          status: 400,
          message: "Debe existir al menos un administrador activo en el sistema",
        };
      }
    }

    await userModel.updateUserRoleModel(id, role);
    const updatedUser = await userModel.getUserByIdModel(id);

    if (!updatedUser) {
      return { status: 404, message: "Usuario no encontrado tras actualizar" };
    }

    return {
      status: 200,
      message: "Rol actualizado correctamente",
      user: formatAdminUser(updatedUser),
    };
  } catch {
    return { status: 500, message: "Error interno al actualizar el rol del usuario" };
  }
}

// Activa o desactiva la cuenta de un usuario desde la vista de administración
export async function updateUserStatusService(req: AuthRequest) {
  try {
    const id = parseUserId(req.params.id);
    const { isActive } = req.body;

    if (!id) {
      return { status: 400, message: "ID de usuario obligatorio" };
    }

    if (typeof isActive !== "boolean") {
      return { status: 400, message: "El estado isActive debe ser booleano" };
    }

    // Evita que el administrador desactive su propia cuenta
    if (req.user?.id === id && !isActive) {
      return { status: 400, message: "No puedes desactivar tu propia cuenta" };
    }

    const targetUser = await userModel.getUserByIdModel(id);
    if (!targetUser) {
      return { status: 404, message: "Usuario no encontrado" };
    }

    // Evita desactivar al único administrador activo del sistema
    if (targetUser.role === "ADMIN" && !isActive) {
      const hasOtherAdmin = await hasOtherActiveAdmin(id);
      if (!hasOtherAdmin) {
        return {
          status: 400,
          message: "No puedes desactivar al único administrador activo",
        };
      }
    }

    await userModel.updateUserStatusModel(id, isActive);
    const updatedUser = await userModel.getUserByIdModel(id);

    if (!updatedUser) {
      return { status: 404, message: "Usuario no encontrado tras actualizar" };
    }

    return {
      status: 200,
      message: isActive ? "Usuario activado correctamente" : "Usuario desactivado correctamente",
      user: formatAdminUser(updatedUser),
    };
  } catch {
    return { status: 500, message: "Error interno al actualizar el estado del usuario" };
  }
}