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
    isProtectedAdmin: false,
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

// Protege una cuenta existente por email durante la inicialización, nunca desde una ruta pública
export async function protectAdminByEmailModel(email: string) {
  return db.transaction(async (tx) => {
    const users = await tx.orm.public.User.all();
    const targetUser = users.find(
      (user) => user.email.trim().toLowerCase() === email
    );

    if (!targetUser) {
      return { status: "NOT_FOUND" as const };
    }

    const existingProtectedAdmin = users.find((user) => user.isProtectedAdmin);
    if (existingProtectedAdmin && existingProtectedAdmin.id !== targetUser.id) {
      return { status: "ALREADY_CONFIGURED" as const };
    }

    const updatedUser = await tx.orm.public.User.where({ id: targetUser.id }).update({
      role: "ADMIN",
      isActive: true,
      isProtectedAdmin: true,
    });

    return { status: "PROTECTED" as const, user: updatedUser };
  });
}

// Actualiza roles bajo un bloqueo compartido para serializar cambios administrativos
export async function updateUserRoleSafelyModel(id: string, role: "USER" | "ADMIN") {
  return db.transaction(async (tx) => {
    const protectedAdmin = await tx.orm.public.User
      .where({ isProtectedAdmin: true })
      .forNoKeyUpdate()
      .first();

    if (!protectedAdmin) {
      return { status: "PROTECTED_ADMIN_NOT_CONFIGURED" as const };
    }

    const targetUser = await tx.orm.public.User.where({ id }).first();
    if (!targetUser) {
      return { status: "NOT_FOUND" as const };
    }

    if (targetUser.isProtectedAdmin) {
      return { status: "PROTECTED" as const };
    }

    if (targetUser.role === "ADMIN" && targetUser.isActive && role !== "ADMIN") {
      const activeAdmins = await tx.orm.public.User.where({
        role: "ADMIN",
        isActive: true,
      }).all();

      if (activeAdmins.length <= 1) {
        return { status: "LAST_ADMIN" as const };
      }
    }

    const updatedUser = await tx.orm.public.User.where({ id }).update({ role });
    if (!updatedUser) {
      return { status: "NOT_FOUND" as const };
    }

    return { status: "UPDATED" as const, user: updatedUser };
  });
}

// Actualiza estados bajo el mismo bloqueo para evitar carreras con el cambio de roles
export async function updateUserStatusSafelyModel(id: string, isActive: boolean) {
  return db.transaction(async (tx) => {
    const protectedAdmin = await tx.orm.public.User
      .where({ isProtectedAdmin: true })
      .forNoKeyUpdate()
      .first();

    if (!protectedAdmin) {
      return { status: "PROTECTED_ADMIN_NOT_CONFIGURED" as const };
    }

    const targetUser = await tx.orm.public.User.where({ id }).first();
    if (!targetUser) {
      return { status: "NOT_FOUND" as const };
    }

    if (targetUser.isProtectedAdmin) {
      return { status: "PROTECTED" as const };
    }

    if (targetUser.role === "ADMIN" && targetUser.isActive && !isActive) {
      const activeAdmins = await tx.orm.public.User.where({
        role: "ADMIN",
        isActive: true,
      }).all();

      if (activeAdmins.length <= 1) {
        return { status: "LAST_ADMIN" as const };
      }
    }

    const updatedUser = await tx.orm.public.User.where({ id }).update({ isActive });
    if (!updatedUser) {
      return { status: "NOT_FOUND" as const };
    }

    return { status: "UPDATED" as const, user: updatedUser };
  });
}
