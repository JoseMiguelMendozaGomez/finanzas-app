import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma/client";

/** Días que se guarda el registro de avisos enviados. */
export const NOTIFICATION_LOG_DAYS = 60;

/**
 * Marca un aviso como enviado. Devuelve false si ya estaba (otro envío llegó primero):
 * la clave única (usuario, tipo, id, día) es la defensa real contra duplicados.
 */
export async function claimNotification(userId: string, kind: string, refId: string, dayKey: string): Promise<boolean> {
  try {
    await prisma.notificationLog.create({ data: { userId, kind, refId, dayKey } });
    return true;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return false;
    throw e;
  }
}

export async function cleanupNotificationLog(now = new Date()) {
  await prisma.notificationLog.deleteMany({
    where: { createdAt: { lt: new Date(now.getTime() - NOTIFICATION_LOG_DAYS * 86_400_000) } },
  });
}
