import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma/client";

/** Id de la suscripción push de ESTE navegador, para borrarla al cerrar sesión aquí. */
export const PUSH_DEVICE_COOKIE = "inverza-push";
const COOKIE_SECONDS = 60 * 60 * 24 * 400;

export async function rememberPushDevice(subscriptionId: string) {
  (await cookies()).set(PUSH_DEVICE_COOKIE, subscriptionId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_SECONDS,
  });
}

/** Al cerrar sesión: deja de mandar avisos de esta cuenta a este navegador. Nunca lanza. */
export async function forgetThisPushDevice(userId: string) {
  try {
    const store = await cookies();
    const id = store.get(PUSH_DEVICE_COOKIE)?.value;
    if (id) await prisma.pushSubscription.deleteMany({ where: { id, userId } });
    store.delete(PUSH_DEVICE_COOKIE);
  } catch {
    // sin cookies o sin base: el cierre de sesión sigue igual
  }
}

/** Cerrar sesión en todos lados o cambiar la contraseña: ningún dispositivo sigue recibiendo avisos. */
export async function forgetAllPushDevices(userId: string) {
  await prisma.pushSubscription.deleteMany({ where: { userId } }).catch(() => {});
}

/** Dispositivos con avisos por cuenta; al pasar, se borra el que hace más tiempo no se usa. */
export const MAX_PUSH_DEVICES = 10;

export async function trimPushDevices(userId: string) {
  const extra = await prisma.pushSubscription.findMany({
    where: { userId },
    orderBy: { lastSeenAt: "desc" },
    skip: MAX_PUSH_DEVICES,
    select: { id: true },
  });
  if (extra.length) await prisma.pushSubscription.deleteMany({ where: { id: { in: extra.map((e) => e.id) } } });
}

/** Pedido desde otra página (otro origen): se rechaza. Sin cabecera Origin (apps, curl) se deja pasar a la sesión. */
export function isCrossOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== new URL(request.url).host;
  } catch {
    return true;
  }
}
