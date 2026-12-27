import { prisma } from "@/lib/prisma/client";
import { sendEmail } from "@/lib/email/send";
import { newToken, VERIFY_PREFIX } from "@/lib/auth/tokens";

// Archivo interno (no es una Server Action): solo el servidor decide a quién se envía.
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const RESEND_COOLDOWN_MS = 2 * 60 * 1000;

/** Envía (o reenvía) el enlace para confirmar el correo. No hace nada si ya está verificado. */
export async function sendVerificationEmail(email: string) {
  const identifier = VERIFY_PREFIX + email;
  const recent = await prisma.verificationToken.findFirst({
    where: { identifier, expires: { gt: new Date(Date.now() + VERIFY_TTL_MS - RESEND_COOLDOWN_MS) } },
    select: { token: true },
  });
  if (recent) return "espera" as const;

  await prisma.verificationToken.deleteMany({ where: { identifier } });
  const { token, hash } = newToken();
  await prisma.verificationToken.create({ data: { identifier, token: hash, expires: new Date(Date.now() + VERIFY_TTL_MS) } });

  const url = `${process.env.NEXTAUTH_URL}/verificar-correo?token=${token}`;
  await sendEmail({
    to: email,
    subject: "Confirma tu correo — Inverza",
    html: `
      <p>¡Bienvenido a Inverza! Confirma que este correo es tuyo para recibir tus recordatorios y poder recuperar tu cuenta.</p>
      <p><a href="${url}" style="display:inline-block;background:#a04c90;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:600">Confirmar mi correo</a></p>
      <p style="color:#7a6b78;font-size:13px">El enlace vence en 24 horas. Si no creaste una cuenta en Inverza, ignora este mensaje.</p>
    `,
  });
  return "enviado" as const;
}
