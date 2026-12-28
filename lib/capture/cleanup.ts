import { prisma } from "@/lib/prisma/client";

/** Días que se guardan las capturas descartadas (lo promete la Política de privacidad). */
export const DISCARDED_RETENTION_DAYS = 30;

/** Borra capturas descartadas viejas y códigos de Gmail vencidos. Corre con el cron de cada hora. */
export async function cleanupCaptures(now = new Date()) {
  const cutoff = new Date(now.getTime() - DISCARDED_RETENTION_DAYS * 86_400_000);
  await prisma.pendingExpense.deleteMany({ where: { status: "DISCARDED", resolvedAt: { lt: cutoff } } });
  await prisma.forwardingVerification.deleteMany({ where: { expiresAt: { lt: now } } });
}
