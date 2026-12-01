import type { Request } from "express";
import bcrypt from "bcryptjs";
import * as userModel from "../models/user.model";
import { createToken } from "./token.service";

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
        role: newUser.role,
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

    // 5. Firmar JWT con id y role
    const token = createToken({
      id: userData.id,
      role: userData.role,
    });

    return {
      status: 200,
      token,
      user: {
        id: userData.id,
        name: userData.name,
        username: userData.username,
        email: userData.email,
        role: userData.role,
      },
    };
  } catch (e) {
    return { status: 500, message: "Error interno del servidor al iniciar sesión" };
  }
}