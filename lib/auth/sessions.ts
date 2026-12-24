import { prisma } from "@/lib/prisma/client";

/** Invalida todas las sesiones abiertas de la cuenta (en todos los dispositivos). */
export async function invalidateAllSessions(userId: string) {
  await prisma.user.update({
    where: { id: userId },
    data: { sessionVersion: { increment: 1 } },
  });
}
