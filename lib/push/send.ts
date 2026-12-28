import { accessFor } from "@/lib/billing/rules";
import { billingEnabled } from "@/lib/billing/config";
import { isAdminEmail } from "@/lib/monitoring/admin";
import { buildPushPayload } from "@block65/webcrypto-web-push";
import { prisma } from "@/lib/prisma/client";
import { buildPayload, type PushPayload } from "@/lib/push/payload";
import { VAPID_PUBLIC_ENV } from "@/lib/push/config";
import { isAllowedPushEndpoint } from "@/lib/push/hosts";

export type PushKind = "payments" | "budgets" | "evening" | "test";

/** Cuánto espera el servicio de push a un teléfono apagado antes de descartar el aviso. */
const TTL_SECONDS: Record<PushKind, number> = { payments: 12 * 3600, budgets: 6 * 3600, evening: 3 * 3600, test: 120 };
const MAX_FAILS = 5;
const FETCH_TIMEOUT_MS = 10_000;

export interface SendResult {
  sent: number;
  removed: number;
  failed: number;
}

function vapidKeys() {
  // Se leen en cada envío: en el Worker las variables llegan con la petición.
  const publicKey = process.env[VAPID_PUBLIC_ENV];
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}

export const pushConfigured = () => vapidKeys() !== null;

/** Servicio de push (fcm.googleapis.com, web.push.apple.com…) para los logs: nunca el endpoint completo. */
function serviceOf(endpoint: string) {
  try {
    return new URL(endpoint).host;
  } catch {
    return "?";
  }
}

/**
 * Envía un aviso a todos los dispositivos de la persona, respetando sus preferencias.
 * Nunca lanza: un dispositivo que falla no detiene a los demás (ni a otras personas).
 */
export async function sendToUser(userId: string, payload: PushPayload, kind: PushKind): Promise<SendResult> {
  const result: SendResult = { sent: 0, removed: 0, failed: 0 };
  const vapid = vapidKeys();
  if (!vapid) return result;

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        pushPayments: true,
        pushBudgets: true,
        pushEvening: true,
        email: true,
        billingExempt: true,
        subscription: { select: { status: true, trialEndsAt: true, currentPeriodEnd: true, cancelAt: true } },
        pushSubscriptions: { select: { id: true, endpoint: true, p256dh: true, auth: true, failCount: true } },
      },
    });
    if (!user) return result;
    if (kind === "payments" && !user.pushPayments) return result;
    if (kind === "budgets" && !user.pushBudgets) return result;
    if (kind === "evening" && !user.pushEvening) return result;
    // Suscripción terminada (o nunca empezada): sin avisos, salvo la prueba manual.
    const access = accessFor({ enabled: billingEnabled(), exempt: user.billingExempt || isAdminEmail(user.email), sub: user.subscription });
    if (!access.canWrite && kind !== "test") return result;

    const data = buildPayload(payload);
    for (const sub of user.pushSubscriptions) {
      // Segunda barrera (la primera está al suscribirse): nunca se envía fuera de los servicios de push.
      if (!isAllowedPushEndpoint(sub.endpoint)) {
        result.removed++;
        await prisma.pushSubscription.deleteMany({ where: { id: sub.id } }).catch(() => {});
        continue;
      }
      let status = 0;
      try {
        const request = await buildPushPayload(
          { data: { ...data }, options: { ttl: TTL_SECONDS[kind], urgency: "normal" } },
          { endpoint: sub.endpoint, expirationTime: null, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          vapid
        );
        const res = await fetch(sub.endpoint, {
          method: "POST",
          headers: request.headers,
          body: request.body,
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        });
        status = res.status;
        await res.body?.cancel().catch(() => {});
      } catch {
        status = 0; // red, tiempo agotado o suscripción con claves inválidas
      }

      if (status >= 200 && status < 300) {
        result.sent++;
        await prisma.pushSubscription
          .update({ where: { id: sub.id }, data: { failCount: 0, lastSeenAt: new Date() } })
          .catch(() => {});
      } else if (status === 404 || status === 410) {
        // El navegador ya no tiene esa suscripción (desinstaló, borró datos, revocó el permiso).
        result.removed++;
        await prisma.pushSubscription.deleteMany({ where: { id: sub.id } }).catch(() => {});
      } else {
        result.failed++;
        console.warn(`[push] envío fallido (${serviceOf(sub.endpoint)}): estado ${status || "sin respuesta"}`);
        if (sub.failCount + 1 >= MAX_FAILS) {
          result.removed++;
          await prisma.pushSubscription.deleteMany({ where: { id: sub.id } }).catch(() => {});
        } else {
          await prisma.pushSubscription
            .update({ where: { id: sub.id }, data: { failCount: { increment: 1 } } })
            .catch(() => {});
        }
      }
    }
  } catch (e) {
    console.error(`[push] no se pudo enviar: ${e instanceof Error ? e.name : "error"}`);
  }
  return result;
}
