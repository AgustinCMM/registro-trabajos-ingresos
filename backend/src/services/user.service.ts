import type { Request } from "express";
import bcrypt from "bcryptjs";
import * as userModel from "../models/user.model";
import { createToken } from "./token.service";
import type { AuthRequest } from "../middlewares/token.middleware";

// Lógica para registrar un usuario
export async function registerUserService(req: Request) {
  const { name, username, email, password } = req.body;

  // Validar que no falten campos obligatorios
  if (!name || !username || !email || !password) {
    return {
      status: 400,
      message: "Todos los campos son obligatorios",
    };
  }

  try {
    // Encriptar la contraseña antes de enviarla al modelo
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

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
  } catch (e: any) {
    // Código PostgreSQL 23505 = violación de restricción UNIQUE (email o username duplicado)
    if (e.sqlState === "23505" || e.code === "23505") {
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
    // 1. Consultar usuario en la capa de Modelo
    const userData = await userModel.getUserByEmailModel(email);

    // 2. Verificar que exista y esté activo
    if (!userData || !userData.isActive) {
      return { status: 401, message: "Credenciales inválidas" };
    }

    // 3. Comparar contraseña enviada con el hash almacenado
    const isPasswordValid = await bcrypt.compare(password, userData.password);
    if (!isPasswordValid) {
      return { status: 401, message: "Credenciales inválidas" };
    }

    // 4. Registrar fecha de último acceso
    await userModel.updateLastLoginModel(userData.id);

    // 5. Firmar JWT con id y role (única fuente de verdad para permisos)
    const token = createToken({
      id: userData.id,
      role: userData.role,
    });

    return {
      status: 200,
      token,
    };
  } catch (e) {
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
  } catch (e) {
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
  } catch (e) {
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

    // Construir solo con los campos permitidos que vengan informados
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

    // Evitar llamada innecesaria a BD si el body viene vacío
    if (Object.keys(dataToUpdate).length === 0) {
      return { status: 400, message: "No se enviaron datos válidos para actualizar" };
    }

    await userModel.updateUserProfileModel(req.user.id, dataToUpdate);

    // Recupera el registro actualizado para devolverlo limpio (sin password)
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
  } catch (e: any) {
    // Error de unicidad en PostgreSQL (email o username ya en uso por otra cuenta)
    if (e.sqlState === "23505" || e.code === "23505") {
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
    const rawId = req.params.id;
    const { role } = req.body;

    // Normaliza y valida el ID para evitar el tipo string | string[] (ts 2345)
    if (typeof rawId !== "string" || rawId.trim() === "") {
      return { status: 400, message: "ID de usuario obligatorio" };
    }
    const id = rawId.trim();

    // Valida que el rol recibido sea uno de los permitidos
    if (role !== "USER" && role !== "ADMIN") {
      return { status: 400, message: "Rol inválido. Debe ser USER o ADMIN" };
    }

    const targetUser = await userModel.getUserByIdModel(id);
    if (!targetUser) {
      return { status: 404, message: "Usuario no encontrado" };
    }

    await userModel.updateUserRoleModel(id, role);
    const updatedUser = await userModel.getUserByIdModel(id);

    if (!updatedUser) {
      return { status: 404, message: "Usuario no encontrado tras actualizar" };
    }

    return {
      status: 200,
      message: "Rol actualizado correctamente",
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        username: updatedUser.username,
        email: updatedUser.email,
        role: updatedUser.role,
        isActive: updatedUser.isActive,
        lastLogin: updatedUser.lastLogin,
      },
    };
  } catch (e) {
    return { status: 500, message: "Error interno al actualizar el rol del usuario" };
  }
}

// Activa o desactiva la cuenta de un usuario desde la vista de administración
export async function updateUserStatusService(req: AuthRequest) {
  try {
    const rawId = req.params.id;
    const { isActive } = req.body;

    // Normaliza y valida el ID para evitar el tipo string | string[] (ts 2345)
    if (typeof rawId !== "string" || rawId.trim() === "") {
      return { status: 400, message: "ID de usuario obligatorio" };
    }
    const id = rawId.trim();

    if (typeof isActive !== "boolean") {
      return { status: 400, message: "El estado isActive debe ser booleano" };
    }

    // Evita que el administrador desactive su propia sesión activa
    if (req.user?.id === id && !isActive) {
      return { status: 400, message: "No puedes desactivar tu propia cuenta" };
    }

    const targetUser = await userModel.getUserByIdModel(id);
    if (!targetUser) {
      return { status: 404, message: "Usuario no encontrado" };
    }

    await userModel.updateUserStatusModel(id, isActive);
    const updatedUser = await userModel.getUserByIdModel(id);

    if (!updatedUser) {
      return { status: 404, message: "Usuario no encontrado tras actualizar" };
    }

    return {
      status: 200,
      message: isActive ? "Usuario activado correctamente" : "Usuario desactivado correctamente",
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        username: updatedUser.username,
        email: updatedUser.email,
        role: updatedUser.role,
        isActive: updatedUser.isActive,
        lastLogin: updatedUser.lastLogin,
      },
    };
  } catch (e) {
    return { status: 500, message: "Error interno al actualizar el estado del usuario" };
  }
}