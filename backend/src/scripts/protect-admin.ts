import "dotenv/config";
import { protectAdminByEmailModel } from "../models/user.model";
import { db } from "../prisma/db";

async function main() {
  const email = process.env.PROTECTED_ADMIN_EMAIL?.trim().toLowerCase();
  if (!email) {
    throw new Error("Define PROTECTED_ADMIN_EMAIL en el .env local antes de ejecutar este comando.");
  }

  const result = await protectAdminByEmailModel(email);

  if (result.status === "NOT_FOUND") {
    throw new Error("No existe una cuenta con el email configurado; no se modificó ninguna cuenta.");
  }

  if (result.status === "ALREADY_CONFIGURED") {
    throw new Error("Ya existe otra cuenta protegida; no se modificó ninguna cuenta.");
  }

  console.log("La cuenta protegida quedó configurada como administradora activa.");
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : "No se pudo configurar la cuenta protegida.");
  process.exitCode = 1;
} finally {
  await db.close();
}
