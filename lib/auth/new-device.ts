import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/prisma/client";
import { sendEmail } from "@/lib/email/send";
import { securityEmail } from "@/lib/auth/security-email";
import { countryName, describeBrowser } from "@/lib/auth/device-name";
import { getUserTimeZone } from "@/lib/utils/user-time";

/**
 * Marca de "este navegador ya entró antes". Es un número al azar, sin datos de la
 * persona; quien entra desde otro navegador no la tiene y eso dispara el aviso.
 */
export const DEVICE_COOKIE = "inverza-dispositivo";
const DEVICE_COOKIE_SECONDS = 60 * 60 * 24 * 400; // el máximo que permiten los navegadores
/** Recién registrada: el primer inicio de sesión no avisa (es la misma persona que acaba de crearla). */
const NEW_ACCOUNT_MS = 10 * 60 * 1000;

/**
 * Al iniciar sesión: si este navegador no tiene la marca, se la pone y se avisa por
 * correo. Nunca debe impedir entrar: cualquier fallo se ignora.
 */
export async function alertIfNewDevice(userId: string) {
  try {
    const store = await cookies();
    if (store.get(DEVICE_COOKIE)) return;
    store.set(DEVICE_COOKIE, crypto.randomUUID(), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: DEVICE_COOKIE_SECONDS,
    });

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, createdAt: true } });
    if (!user || Date.now() - user.createdAt.getTime() < NEW_ACCOUNT_MS) return;

    const h = await headers();
    const browser = describeBrowser(h.get("user-agent"));
    const country = countryName(h.get("cf-ipcountry"));
    const base = process.env.AUTH_URL ?? "https://inverza.dev";
    await sendEmail({
      to: user.email,
      subject: "Nuevo inicio de sesión en tu cuenta — Inverza",
      html: securityEmail(
        `Alguien entró a tu cuenta de Inverza desde <strong>${browser}</strong>${country ? `, en ${country} (aproximado)` : ""}. Es un navegador que no habíamos visto antes en tu cuenta.`,
        `Si no fuiste tú, <a href="${base}/perfil" style="color:#853a77">cambia tu contraseña</a> ahora: eso cierra la sesión en todos los dispositivos.`,
        await getUserTimeZone()
      ),
    });
  } catch {
    // sin cookies (fuera de una petición) o el correo falló: no se bloquea la entrada
  }
}
