import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { allowRequest } from "@/lib/security/rate-limit";
import { unsubscribeSchema } from "@/lib/push/schemas";
import { isCrossOrigin, PUSH_DEVICE_COOKIE } from "@/lib/push/devices";

/** Apaga los avisos de este navegador. Solo borra si la suscripción es de la cuenta de la sesión. */
export async function POST(request: Request) {
  if (isCrossOrigin(request)) return NextResponse.json({ error: "Origen no permitido" }, { status: 403 });
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!(await allowRequest("AUTH_LIMITER", "push"))) {
    return NextResponse.json({ error: "Demasiados intentos" }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = unsubscribeSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });

  await prisma.pushSubscription.deleteMany({ where: { endpoint: parsed.data.endpoint, userId } });
  (await cookies()).delete(PUSH_DEVICE_COOKIE);
  return NextResponse.json({ ok: true });
}
