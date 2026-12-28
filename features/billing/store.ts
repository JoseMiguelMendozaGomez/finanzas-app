import { prisma } from "@/lib/prisma/client";
import { subscriptionFields, userIdFromCustomData, type PaddleSubscription } from "@/lib/billing/paddle";

export type SaveResult = "saved" | "stale" | "unknown-user";

/**
 * Guarda el estado de una suscripción de Paddle. Lo llaman el webhook y la vuelta del pago
 * (lo que llegue primero). Avisos más viejos que lo guardado se ignoran (Paddle no garantiza orden).
 * `trustedUserId`: el usuario de la sesión cuando ya se comprobó que la suscripción es suya.
 */
export async function saveSubscription(sub: PaddleSubscription, trustedUserId?: string): Promise<SaveResult> {
  const fields = subscriptionFields(sub);
  const existing = await prisma.subscription.findUnique({
    where: { paddleSubscriptionId: fields.paddleSubscriptionId },
    select: { userId: true, paddleUpdatedAt: true },
  });

  if (existing) {
    if (existing.paddleUpdatedAt > fields.paddleUpdatedAt) return "stale";
    await prisma.subscription.update({ where: { paddleSubscriptionId: fields.paddleSubscriptionId }, data: fields });
    return "saved";
  }

  const userId = trustedUserId ?? userIdFromCustomData(sub);
  if (!userId) return "unknown-user";
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) return "unknown-user";

  // Una fila por usuario: si vuelve a suscribirse después de cancelar, la fila pasa a la nueva.
  await prisma.subscription.upsert({
    where: { userId },
    create: { userId, ...fields },
    update: { ...fields, cancelReason: null },
  });
  return "saved";
}
