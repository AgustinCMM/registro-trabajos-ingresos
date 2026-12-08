import { db } from "../prisma/db";

// Registro de usuario
export async function registerUserModel(
  name: string,
  username: string,
  email: string,
  password: string
) {
  const created = await db.orm.public.User.create({
    name,
    username,
    email,
    password,
    role: "USER",
    isActive: true,
  });

  return created;
}

// Busca un usuario por su correo electrónico
export async function getUserByEmailModel(email: string) {
  const result = await db.orm.public.User.where({
    email,
  }).first();

  return result;
}

// Busca un usuario por su ID
export async function getUserByIdModel(id: string) {
  const result = await db.orm.public.User.where({
    id,
  }).first();

  return result;
}

// Obtiene todos los usuarios registrados
export async function getAllUsersModel() {
  const result = await db.orm.public.User.all();

  return result;
}

// Actualiza la fecha del último inicio de sesión del usuario
export async function updateLastLoginModel(id: string) {
  await db.orm.public.User.where({ id }).update({
    lastLogin: new Date(),
  });
}

// Actualiza los datos permitidos del perfil de un usuario por su ID
export async function updateUserProfileModel(
  id: string,
  data: {
    name?: string;
    username?: string;
    email?: string;
    password?: string;
  }
) {
  const updated = await db.orm.public.User.where({ id }).update(data);
  return updated;
}

// Actualiza el rol de un usuario por su ID
export async function updateUserRoleModel(id: string, role: "USER" | "ADMIN") {
  const updated = await db.orm.public.User.where({ id }).update({ role });
  return updated;
}

// Actualiza el estado activo/inactivo de un usuario por su ID
export async function updateUserStatusModel(id: string, isActive: boolean) {
  const updated = await db.orm.public.User.where({ id }).update({ isActive });
  return updated;
}