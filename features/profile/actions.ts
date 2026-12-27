"use server";

import { revalidatePath } from "next/cache";
import { auth, signOut } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { logError } from "@/lib/monitoring/log-error";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { invalidateAllSessions } from "@/lib/auth/sessions";
import { sendEmail } from "@/lib/email/send";
import { securityEmail } from "@/lib/auth/security-email";
import {
  updateProfileSchema,
  changePasswordSchema,
  resetTransactionsSchema,
  deleteAccountSchema,
} from "./schemas";

export type ActionState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
};

export async function updateProfileAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  }

  const parsed = updateProfileSchema.safeParse({
    name: formData.get("name"),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  await prisma.user.update({
    where: { id: userId },
    data: { name: parsed.data.name },
  });

  revalidatePath("/perfil");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function changePasswordAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  }

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword") ?? undefined,
    newPassword: formData.get("newPassword"),
    confirmNewPassword: formData.get("confirmNewPassword"),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    return { message: "No se pudo verificar tu cuenta." };
  }

  // Sin contraseña (entró con Google): puede crear la primera sin "actual".
  if (user.hashedPassword) {
    if (!parsed.data.currentPassword) {
      return { errors: { currentPassword: ["Ingresa tu contraseña actual"] } };
    }
    const isValid = await verifyPassword(
      parsed.data.currentPassword,
      user.hashedPassword
    );
    if (!isValid) {
      return {
        errors: { currentPassword: ["Contraseña actual incorrecta"] },
      };
    }
  }

  const hashedPassword = await hashPassword(parsed.data.newPassword);
  // Cambiar la contraseña cierra la sesión en todos los dispositivos (también en este).
  await prisma.user.update({
    where: { id: userId },
    data: { hashedPassword, sessionVersion: { increment: 1 } },
  });
  await sendEmail({
    to: user.email,
    subject: "Tu contraseña cambió — Inverza",
    html: securityEmail(
      "La contraseña de tu cuenta de Inverza se cambió desde Perfil. Cerramos la sesión en todos tus dispositivos.",
      "Si no fuiste tú, recupera tu cuenta con «¿Olvidaste tu contraseña?» en la pantalla de inicio de sesión."
    ),
  }).catch(() => {});

  await signOut({ redirectTo: "/login?aviso=clave" });
  return { success: true };
}

/** "Cerrar sesión en todos los dispositivos": invalida todas las sesiones, también esta. */
export async function signOutEverywhereAction() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return;
  await invalidateAllSessions(userId);
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (user) {
    await sendEmail({
      to: user.email,
      subject: "Cerraste sesión en todos tus dispositivos — Inverza",
      html: securityEmail("Se cerró la sesión de tu cuenta de Inverza en todos los dispositivos."),
    }).catch(() => {});
  }
  await signOut({ redirectTo: "/login?aviso=sesiones" });
}

const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_AVATAR_BYTES = 3 * 1024 * 1024; // 3MB — el cliente ya lo redimensiona antes de subir

/** Revisa las primeras bytes: el tipo que declara el navegador se puede falsificar. */
function isRealImage(bytes: Uint8Array, type: string) {
  const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (type === "image/jpeg") return starts(0xff, 0xd8, 0xff);
  if (type === "image/png") return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  if (type === "image/webp")
    return starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  return false;
}

export async function uploadAvatarAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  }

  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) {
    return { message: "Seleccioná una foto." };
  }
  if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
    return { message: "Formato no soportado. Usá JPG, PNG o WEBP." };
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return { message: "La imagen es muy pesada." };
  }

  const data = new Uint8Array(await file.arrayBuffer());
  if (!isRealImage(data, file.type)) {
    return { message: "Ese archivo no parece una foto. Usa una JPG, PNG o WEBP." };
  }

  try {
    await prisma.userAvatar.upsert({
      where: { userId },
      create: { userId, data, mimeType: file.type },
      update: { data, mimeType: file.type },
    });
  } catch (e) {
    // Queda en /admin con el motivo real; a la persona le damos un mensaje claro.
    await logError({
      source: "server",
      message: `Subir foto de perfil: ${e instanceof Error ? e.message : String(e)}`,
      path: "/perfil",
      stack: e instanceof Error ? e.stack : null,
      userId,
    });
    return { message: "No pudimos guardar la foto. Intenta de nuevo en un momento." };
  }

  revalidatePath("/perfil");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteAvatarAction() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return;

  await prisma.userAvatar.deleteMany({ where: { userId } });

  revalidatePath("/perfil");
  revalidatePath("/dashboard");
}

/**
 * Borra todos los ingresos y gastos del usuario para empezar de cero. Pide la contraseña.
 * Categorías, metas y recordatorios se conservan; los recordatorios vinculados a un
 * movimiento se borran con él (onDelete: Cascade en el esquema).
 */
export async function resetTransactionsAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  }

  const parsed = resetTransactionsSchema.safeParse({
    password: formData.get("password") ?? undefined,
    confirmEmail: formData.get("confirmEmail") ?? undefined,
  });
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, hashedPassword: true },
  });
  if (!user) {
    return { message: "No se pudo verificar tu cuenta." };
  }
  const identityError = await checkIdentity(user, parsed.data);
  if (identityError) return identityError;

  const { count } = await prisma.transaction.deleteMany({ where: { userId } });

  for (const path of ["/perfil", "/dashboard", "/resumen", "/categorias", "/reportes", "/recordatorios"]) {
    revalidatePath(path);
  }
  return {
    success: true,
    message:
      count === 1
        ? "Se borró 1 movimiento. Tus cuentas quedaron en cero."
        : `Se borraron ${count} movimientos. Tus cuentas quedaron en cero.`,
  };
}

/**
 * Elimina la cuenta y todos sus datos (lo exigen las tiendas de apps). Pide la contraseña.
 * Los movimientos se borran primero: su categoría tiene onDelete: Restrict y, en el borrado
 * en cascada del usuario, Postgres podría intentar borrar una categoría antes que sus
 * movimientos. El resto (categorías, metas, recordatorios, avatar) cae por Cascade.
 * También se borran los enlaces de recuperación de contraseña pendientes de ese correo.
 */
export async function deleteAccountAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  }

  const parsed = deleteAccountSchema.safeParse({
    password: formData.get("password") ?? undefined,
    confirmEmail: formData.get("confirmEmail") ?? undefined,
  });
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, hashedPassword: true },
  });
  if (!user) {
    return { message: "No se pudo verificar tu cuenta." };
  }
  const identityError = await checkIdentity(user, parsed.data);
  if (identityError) return identityError;

  await prisma.$transaction([
    prisma.transaction.deleteMany({ where: { userId } }),
    prisma.verificationToken.deleteMany({ where: { identifier: { in: [user.email, `verify:${user.email}`] } } }),
    prisma.errorLog.deleteMany({ where: { userId } }),
    prisma.feedback.deleteMany({ where: { userId } }),
    prisma.user.delete({ where: { id: userId } }),
  ]);

  // Cierra la sesión y lleva a la portada; signOut redirige (lanza), no devuelve.
  await signOut({ redirectTo: "/?cuenta=eliminada" });
  return { success: true };
}

/**
 * Confirma que quien pide una acción peligrosa es el dueño de la cuenta: con su
 * contraseña, o, si la cuenta no tiene (entró con Google), escribiendo su correo.
 * Devuelve el error a mostrar, o null si está bien.
 */
async function checkIdentity(
  user: { email: string; hashedPassword: string | null },
  input: { password: string; confirmEmail: string }
): Promise<ActionState | null> {
  if (user.hashedPassword) {
    if (!input.password) {
      return { errors: { password: ["Ingresa tu contraseña para confirmar"] } };
    }
    const isValid = await verifyPassword(input.password, user.hashedPassword);
    return isValid ? null : { errors: { password: ["Contraseña incorrecta"] } };
  }
  if (input.confirmEmail.toLowerCase() !== user.email.toLowerCase()) {
    return { errors: { confirmEmail: ["Escribe tu correo tal como aparece en tu perfil"] } };
  }
  return null;
}
