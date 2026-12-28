"use server";

import { hashToken, newToken, VERIFY_PREFIX } from "@/lib/auth/tokens";
import { AuthError, CredentialsSignin } from "next-auth";
import { allowRequest, TOO_MANY_MESSAGE } from "@/lib/security/rate-limit";
import { TURNSTILE_FAILED_MESSAGE, verifyTurnstile } from "@/lib/security/turnstile";
import { TOO_MANY_LOGINS_CODE } from "@/lib/auth/limits";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma/client";
import { hashPassword } from "@/lib/auth/password";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { cleanRef, REF_COOKIE } from "@/lib/analytics";
import { sendVerificationEmail } from "@/lib/auth/verify-email";
import { auth, signIn, signOut } from "@/lib/auth/config";
import { markBrowserSession } from "@/lib/auth/browser-session";
import { sendEmail } from "@/lib/email/send";
import { securityEmail } from "@/lib/auth/security-email";
import { forgetAllPushDevices, forgetThisPushDevice } from "@/lib/push/devices";
import {
  loginSchema,
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "./schemas";

export type ActionState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
};

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hora
/** Entre dos correos de recuperación al mismo correo (evita llenar su bandeja). */
const RESET_EMAIL_COOLDOWN_MS = 2 * 60 * 1000;

export async function registerAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    acceptTerms: formData.get("acceptTerms") ?? undefined,
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }
  if (!(await allowRequest("FORMS_LIMITER", "registro"))) return { message: TOO_MANY_MESSAGE };
  if (!(await verifyTurnstile(formData))) return { message: TURNSTILE_FAILED_MESSAGE };

  const existing = await prisma.user.findUnique({
    where: { email: parsed.data.email },
  });
  if (existing) {
    return { errors: { email: ["Ya existe una cuenta con este correo"] } };
  }

  const hashedPassword = await hashPassword(parsed.data.password);
  try {
    await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        hashedPassword,
        termsAcceptedAt: new Date(),
        signupSource: cleanRef((await cookies()).get(REF_COOKIE)?.value),
      },
    });
    await sendVerificationEmail(parsed.data.email).catch(() => {});
  } catch (error) {
    // Dos registros casi simultáneos con el mismo correo pueden pasar el
    // chequeo de "existing" de arriba antes de que el otro termine de
    // crear la cuenta — la restricción única de la base es la última
    // línea de defensa real contra esa carrera.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { errors: { email: ["Ya existe una cuenta con este correo"] } };
    }
    throw error;
  }

  try {
    // Al registrarse se entra con sesión corta (sin "Recordarme").
    await markBrowserSession();
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        message: "Cuenta creada. Inicia sesión con tus datos.",
      };
    }
    throw error;
  }

  return {};
}

export async function logoutAction() {
  // Dispositivo compartido: que no sigan llegando avisos de esta cuenta a este navegador.
  const userId = (await auth())?.user?.id;
  if (userId) await forgetThisPushDevice(userId);
  await signOut({ redirectTo: "/" });
}

export async function loginAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const rememberMe = formData.get("rememberMe") === "on";

  // Chequeo informativo (solo lectura) para dar un mensaje específico —
  // el incremento/bloqueo real de intentos vive en authorize() para no
  // duplicar la lógica de escritura.
  const existing = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { lockedUntil: true },
  });
  if (existing?.lockedUntil && existing.lockedUntil > new Date()) {
    const minutesLeft = Math.ceil(
      (existing.lockedUntil.getTime() - Date.now()) / 60000
    );
    return {
      message: `Cuenta bloqueada temporalmente por demasiados intentos fallidos. Intenta de nuevo en ${minutesLeft} minuto${minutesLeft === 1 ? "" : "s"}.`,
    };
  }

  try {
    if (!rememberMe) await markBrowserSession();
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      rememberMe: rememberMe ? "true" : "false",
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof CredentialsSignin && error.code === TOO_MANY_LOGINS_CODE) {
      return { message: TOO_MANY_MESSAGE };
    }
    if (error instanceof AuthError) {
      return { message: "Correo o contraseña incorrectos" };
    }
    throw error;
  }

  return {};
}

const GENERIC_RESET_MESSAGE =
  "Si el correo existe en nuestro sistema, te enviamos un enlace para restablecer tu contraseña.";

export async function requestPasswordResetAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }
  if (!(await allowRequest("FORMS_LIMITER", "recuperar"))) return { message: TOO_MANY_MESSAGE };
  if (!(await verifyTurnstile(formData))) return { message: TURNSTILE_FAILED_MESSAGE };

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true, hashedPassword: true },
  });

  // Siempre devolvemos el mismo mensaje exista o no la cuenta, para no
  // revelar qué correos están registrados.
  if (user?.hashedPassword) {
    // Si ya mandamos un enlace hace menos de 2 minutos, no se manda otro.
    // (El token se crea con vencimiento = ahora + 1 hora.)
    const recent = await prisma.verificationToken.findFirst({
      where: {
        identifier: parsed.data.email,
        expires: { gt: new Date(Date.now() + RESET_TOKEN_TTL_MS - RESET_EMAIL_COOLDOWN_MS) },
      },
      select: { token: true },
    });
    if (recent) return { success: true, message: GENERIC_RESET_MESSAGE };

    await prisma.verificationToken.deleteMany({
      where: { identifier: parsed.data.email },
    });

    const { token, hash } = newToken();
    await prisma.verificationToken.create({
      data: {
        identifier: parsed.data.email,
        token: hash,
        expires: new Date(Date.now() + RESET_TOKEN_TTL_MS),
      },
    });

    const resetUrl = `${process.env.NEXTAUTH_URL}/reset-password?token=${token}`;
    await sendEmail({
      to: parsed.data.email,
      subject: "Restablece tu contraseña — Inverza",
      html: `
        <p>Recibimos una solicitud para restablecer tu contraseña de Inverza.</p>
        <p><a href="${resetUrl}">Restablecer contraseña</a></p>
        <p>Este enlace vence en 1 hora. Si no pediste esto, ignora este correo — tu contraseña sigue igual.</p>
      `,
    });
  }

  return { success: true, message: GENERIC_RESET_MESSAGE };
}

export async function resetPasswordAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const record = await prisma.verificationToken.findUnique({
    where: { token: hashToken(parsed.data.token) },
  });

  if (!record || record.expires < new Date() || record.identifier.startsWith(VERIFY_PREFIX)) {
    return {
      message: "Este enlace no es válido o ya venció. Solicita uno nuevo.",
    };
  }

  const hashedPassword = await hashPassword(parsed.data.password);
  // La nueva contraseña también cierra todas las sesiones abiertas (sessionVersion + 1).
  const updated = await prisma.user.update({
    where: { email: record.identifier },
    select: { id: true },
    data: {
      hashedPassword,
      failedLoginAttempts: 0,
      lockedUntil: null,
      sessionVersion: { increment: 1 },
      // Abrir el enlace prueba que el correo es suyo.
      emailVerified: new Date(),
    },
  });
  await forgetAllPushDevices(updated.id);
  await sendEmail({
    to: record.identifier,
    subject: "Tu contraseña cambió — Inverza",
    html: securityEmail(
      "La contraseña de tu cuenta de Inverza se cambió con un enlace de recuperación. Cerramos la sesión en todos tus dispositivos.",
      "Si no fuiste tú, pide un enlace nuevo en «¿Olvidaste tu contraseña?» y escríbenos."
    ),
  }).catch(() => {});
  await prisma.verificationToken.deleteMany({
    where: { identifier: record.identifier },
  });

  return { success: true };
}

/** Aviso único para cuentas creadas antes de los términos: registra la aceptación. */
export async function acceptTermsAction() {
  const session = await auth();
  if (!session?.user?.id) return;
  await prisma.user.update({ where: { id: session.user.id }, data: { termsAcceptedAt: new Date() } });
  revalidatePath("/", "layout");
}

/** "Continuar con Google": redirige a Google y, al volver, al dashboard. */
export async function googleSignInAction() {
  await signIn("google", { redirectTo: "/dashboard" });
}
