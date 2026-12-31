// Qué puede hacer cada usuario según su suscripción. La regla vive aquí (pura, con pruebas)
// y se aplica en el servidor: el layout decide qué pantalla ver y cada acción que guarda
// datos pregunta a `writeBlockedMessage` antes de escribir.
import { cache } from "react";
import { prisma } from "@/lib/prisma/client";
import { isAdminEmail } from "@/lib/monitoring/admin";
import { billingEnabled, freeTrialSince } from "./config";
import { FREE_TRIAL_DAYS } from "./plan";

import { accessFor, freeTrialEnd, type Access } from "./rules";
export { accessFor, daysLeft, freeTrialEnd, type Access, type SubscriptionRow } from "./rules";

export const getAccess = cache(async function getAccess(userId: string): Promise<Access> {
  if (!billingEnabled()) return { kind: "free", canWrite: true };
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      billingExempt: true,
      createdAt: true,
      subscription: { select: { status: true, trialEndsAt: true, currentPeriodEnd: true, cancelAt: true } },
    },
  });
  if (!user) return { kind: "none", canWrite: false };
  return accessFor({
    enabled: true,
    exempt: user.billingExempt || isAdminEmail(user.email),
    sub: user.subscription,
    freeTrialEndsAt: freeTrialEnd(user.createdAt, FREE_TRIAL_DAYS, freeTrialSince()),
  });
});

export const READ_ONLY_MESSAGE = "Tu suscripción no está activa: puedes ver tus datos, pero para anotar o cambiar algo reactívala en Perfil → Suscripción.";
export const TRIAL_OVER_MESSAGE = "Tu prueba gratis terminó: tus datos siguen aquí. Para seguir anotando, elige tu plan en Perfil → Suscripción.";

/** null si puede guardar; si no, el mensaje para mostrar. Úsalo en cada acción que crea o edita datos. */
export async function writeBlockedMessage(userId: string): Promise<string | null> {
  const access = await getAccess(userId);
  if (access.canWrite) return null;
  return access.kind === "trial_over" ? TRIAL_OVER_MESSAGE : READ_ONLY_MESSAGE;
}
