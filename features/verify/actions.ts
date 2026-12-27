"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { hashToken, VERIFY_PREFIX } from "@/lib/auth/tokens";
import { sendVerificationEmail } from "@/lib/auth/verify-email";
import { allowRequest, TOO_MANY_MESSAGE } from "@/lib/security/rate-limit";

export type ResendState = { message?: string };

export async function resendVerificationAction(): Promise<ResendState> {
  const session = await auth();
  if (!session?.user?.id) return {};
  if (!(await allowRequest("FORMS_LIMITER", "reenviar"))) return { message: TOO_MANY_MESSAGE };
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true, emailVerified: true } });
  if (!user || user.emailVerified) return { message: "Tu correo ya está confirmado." };
  const r = await sendVerificationEmail(user.email);
  return { message: r === "espera" ? "Ya te enviamos uno hace poco. Revisa tu bandeja (y spam)." : "Listo, te enviamos un enlace nuevo." };
}

export type VerifyState = { ok?: boolean; error?: string };

/** Se llama al pulsar el botón de la página del enlace (no al abrirla: los antivirus de correo abren enlaces solos). */
export async function confirmEmailAction(_prev: VerifyState, formData: FormData): Promise<VerifyState> {
  const token = String(formData.get("token") ?? "");
  if (!/^[a-f0-9]{64}$/.test(token)) return { error: "Este enlace no es válido." };
  const record = await prisma.verificationToken.findUnique({ where: { token: hashToken(token) } });
  if (!record || !record.identifier.startsWith(VERIFY_PREFIX) || record.expires < new Date()) {
    return { error: "Este enlace no es válido o ya venció. Entra a tu cuenta y pide uno nuevo." };
  }
  const email = record.identifier.slice(VERIFY_PREFIX.length);
  await prisma.user.updateMany({ where: { email, emailVerified: null }, data: { emailVerified: new Date() } });
  await prisma.verificationToken.deleteMany({ where: { identifier: record.identifier } });
  revalidatePath("/", "layout");
  return { ok: true };
}
