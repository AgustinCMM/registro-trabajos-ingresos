import crypto from "node:crypto";
import type { Request } from "express";
import bcrypt from "bcryptjs";
import * as userModel from "../models/user.model";
import { createToken } from "./token.service";
import { sendResetPasswordEmail } from "./mail.service";
import { getPasswordValidationError } from "../utils/password.util";
import type { AuthRequest } from "../middlewares/token.middleware";

const FRONTEND_URL = (process.env.FRONTEND_URL || "https://rendimium.vercel.app")
  .trim()
  .replace(/\/$/, "");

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
  isProtectedAdmin?: boolean;
  lastLogin?: Date | string | null;
}) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role,
    isActive: user.isActive ?? true,
    isProtectedAdmin: user.isProtectedAdmin ?? false,
    lastLogin: user.lastLogin ?? null,
  };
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

  const passwordError = getPasswordValidationError(password);
  if (passwordError) {
    return { status: 400, message: passwordError };
  }

  try {
    const normalizedEmail = String(email).trim().toLowerCase();
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await userModel.registerUserModel(
      String(name).trim(),
      String(username).trim(),
      normalizedEmail,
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
    const normalizedEmail = String(email).trim().toLowerCase();
    const userData = await userModel.getUserByEmailModel(normalizedEmail);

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

// Genera un token de recuperación y envía el enlace por correo
export async function forgotPasswordService(req: Request) {
  const rawEmail = req.body?.email;
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";

  if (!email) {
    return { status: 400, message: "El correo electrónico es obligatorio" };
  }

  const responseMessage =
    "Si existe una cuenta activa asociada a ese correo, recibirás un enlace para restablecer tu contraseña.";

  try {
    const user = await userModel.getUserByEmailModel(email);

    if (!user || !user.isActive) {
      return { status: 200, message: responseMessage };
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await userModel.setResetPasswordTokenModel(user.id, tokenHash, expiresAt);

    const resetUrl = `${FRONTEND_URL}/reset-password?token=${rawToken}`;
    await sendResetPasswordEmail(user.email, resetUrl);

    return { status: 200, message: responseMessage };
  } catch {
    return { status: 500, message: "Error al procesar la solicitud de recuperación" };
  }
}

// Valida el token de recuperación y actualiza la contraseña del usuario
export async function resetPasswordService(req: Request) {
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!token || !password) {
    return { status: 400, message: "Token y nueva contraseña obligatorios" };
  }

  const passwordError = getPasswordValidationError(password);
  if (passwordError) {
    return { status: 400, message: passwordError };
  }

  try {
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const user = await userModel.getUserByResetTokenHashModel(tokenHash);

    if (!user || !user.isActive || !user.resetTokenExpiresAt) {
      return { status: 400, message: "El enlace no es válido o ha caducado" };
    }

    if (new Date(user.resetTokenExpiresAt).getTime() <= Date.now()) {
      return { status: 400, message: "El enlace ha caducado. Solicita uno nuevo" };
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await userModel.updatePasswordAndClearResetTokenModel(user.id, hashedPassword);

    return { status: 200, message: "Contraseña actualizada correctamente" };
  } catch {
    return { status: 500, message: "Error al restablecer la contraseña" };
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

// Devuelve solo identidad y rol vigentes para validar cada petición protegida
export async function getAuthenticatedUserService(userId: string) {
  const user = await userModel.getUserByIdModel(userId);
  if (!user || !user.isActive) return null;

  return {
    id: user.id,
    role: user.role,
  };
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
    if (email && email.trim() !== "") dataToUpdate.email = email.trim().toLowerCase();

    if (password !== undefined && password !== "") {
      const passwordError = getPasswordValidationError(password);
      if (passwordError) {
        return { status: 400, message: passwordError };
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

    const result = await userModel.updateUserRoleSafelyModel(id, role);
    if (result.status === "NOT_FOUND") {
      return { status: 404, message: "Usuario no encontrado" };
    }
    if (result.status === "PROTECTED") {
      return { status: 403, message: "No se puede cambiar el rol del administrador protegido" };
    }
    if (result.status === "LAST_ADMIN") {
      return { status: 409, message: "Debe quedar al menos un administrador activo" };
    }
    if (result.status === "PROTECTED_ADMIN_NOT_CONFIGURED") {
      return { status: 503, message: "La cuenta de administrador protegido aún no está configurada" };
    }

    return {
      status: 200,
      message: "Rol actualizado correctamente",
      user: formatAdminUser(result.user),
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

    const result = await userModel.updateUserStatusSafelyModel(id, isActive);
    if (result.status === "NOT_FOUND") {
      return { status: 404, message: "Usuario no encontrado" };
    }
    if (result.status === "PROTECTED") {
      return { status: 403, message: "No se puede desactivar al administrador protegido" };
    }
    if (result.status === "LAST_ADMIN") {
      return { status: 409, message: "No puedes desactivar al último administrador activo" };
    }
    if (result.status === "PROTECTED_ADMIN_NOT_CONFIGURED") {
      return { status: 503, message: "La cuenta de administrador protegido aún no está configurada" };
    }

    return {
      status: 200,
      message: isActive ? "Usuario activado correctamente" : "Usuario desactivado correctamente",
      user: formatAdminUser(result.user),
    };
  } catch {
    return { status: 500, message: "Error interno al actualizar el estado del usuario" };
  }
}
