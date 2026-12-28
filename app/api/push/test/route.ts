import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { pushConfigured, sendToUser } from "@/lib/push/send";
import { isCrossOrigin } from "@/lib/push/devices";

const COOLDOWN_MS = 30_000;

/** "Enviar notificación de prueba": solo a la cuenta de la sesión, máximo una cada 30 s. */
export async function POST(request: Request) {
  if (isCrossOrigin(request)) return NextResponse.json({ error: "Origen no permitido" }, { status: 403 });
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!pushConfigured()) return NextResponse.json({ error: "Avisos sin configurar" }, { status: 503 });

  const recent = await prisma.notificationLog.findFirst({
    where: { userId, kind: "test", createdAt: { gt: new Date(Date.now() - COOLDOWN_MS) } },
    select: { id: true },
  });
  if (recent) return NextResponse.json({ error: "Espera unos segundos" }, { status: 429 });
  await prisma.notificationLog.create({ data: { userId, kind: "test", refId: "test", dayKey: new Date().toISOString() } });

  const result = await sendToUser(
    userId,
    { title: "¡Listo! Los avisos funcionan", body: "Así te vamos a avisar de tus pagos y presupuestos.", url: "/perfil", tag: "prueba" },
    "test"
  );
  if (result.sent === 0) return NextResponse.json({ error: "No llegó a ningún dispositivo" }, { status: 502 });
  return NextResponse.json({ ok: true, sent: result.sent });
}
