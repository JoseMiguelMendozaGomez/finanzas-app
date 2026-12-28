import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { allowRequest } from "@/lib/security/rate-limit";
import { subscriptionSchema } from "@/lib/push/schemas";
import { isCrossOrigin, rememberPushDevice, trimPushDevices } from "@/lib/push/devices";
import { getUserTimeZone } from "@/lib/utils/user-time";

/**
 * Guarda (o renueva) la suscripción push de este navegador para la cuenta de la sesión.
 * El dueño sale SIEMPRE de la sesión: si el endpoint era de otra cuenta, pasa a esta.
 */
export async function POST(request: Request) {
  if (isCrossOrigin(request)) return NextResponse.json({ error: "Origen no permitido" }, { status: 403 });
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!(await allowRequest("AUTH_LIMITER", "push"))) {
    return NextResponse.json({ error: "Demasiados intentos" }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = subscriptionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Suscripción inválida" }, { status: 400 });

  const { endpoint, keys } = parsed.data;
  const userAgent = request.headers.get("user-agent")?.slice(0, 300) ?? null;
  const now = new Date();
  const sub = await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { userId, endpoint, p256dh: keys.p256dh, auth: keys.auth, userAgent },
    update: { userId, p256dh: keys.p256dh, auth: keys.auth, userAgent, lastSeenAt: now, failCount: 0 },
    select: { id: true },
  });
  // Zona horaria del navegador: los recordatorios se envían a la hora local.
  await prisma.user.update({ where: { id: userId }, data: { timeZone: await getUserTimeZone() } });
  await rememberPushDevice(sub.id);
  await trimPushDevices(userId);

  return NextResponse.json({ ok: true });
}
