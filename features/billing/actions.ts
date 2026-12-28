"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import {
  cancelPaddleSubscription,
  getPaddleSubscription,
  getPaddleTransaction,
  paddlePortalUrls,
  resumePaddleSubscription,
  userIdFromCustomData,
} from "@/lib/billing/paddle";
import { saveSubscription } from "./store";

type Result = { ok: true } | { ok: false; message: string };

async function sessionUserId() {
  return (await auth())?.user?.id ?? null;
}

const ERROR = "No pudimos hablar con el sistema de pagos. Intenta de nuevo en un momento.";

/**
 * Vuelta del pago: el navegador avisa que terminó y nosotros le preguntamos a Paddle
 * (no le creemos al navegador). Así no hay que esperar el webhook para entrar a la app.
 */
export async function syncCheckoutAction(transactionId: unknown): Promise<Result> {
  const userId = await sessionUserId();
  if (!userId) return { ok: false, message: "Inicia sesión de nuevo." };
  if (typeof transactionId !== "string" || !/^txn_[a-z0-9]{10,60}$/i.test(transactionId)) {
    return { ok: false, message: "Pago no reconocido." };
  }
  try {
    const txn = await getPaddleTransaction(transactionId);
    if (!txn.subscription_id) return { ok: false, message: "El pago aún se está procesando." };
    const sub = await getPaddleSubscription(txn.subscription_id);
    if (userIdFromCustomData(sub) !== userId) return { ok: false, message: "Ese pago no es de esta cuenta." };
    await saveSubscription(sub, userId);
  } catch {
    return { ok: false, message: ERROR };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

const REASONS = ["caro", "no-la-uso", "falta-algo", "otra-app", "otro"] as const;

/** Cancela al final del periodo pagado (o de la prueba): sigue con todo hasta esa fecha. */
export async function cancelSubscriptionAction(reason: unknown): Promise<Result> {
  const userId = await sessionUserId();
  if (!userId) return { ok: false, message: "Inicia sesión de nuevo." };
  const sub = await prisma.subscription.findUnique({ where: { userId }, select: { paddleSubscriptionId: true } });
  if (!sub) return { ok: false, message: "No tienes una suscripción activa." };
  try {
    const updated = await cancelPaddleSubscription(sub.paddleSubscriptionId, "next_billing_period");
    await saveSubscription(updated, userId);
    const why = REASONS.find((r) => r === reason) ?? null;
    if (why) await prisma.subscription.update({ where: { userId }, data: { cancelReason: why } });
  } catch {
    return { ok: false, message: ERROR };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Se arrepintió antes de la fecha de corte: quita la cancelación. */
export async function resumeSubscriptionAction(): Promise<Result> {
  const userId = await sessionUserId();
  if (!userId) return { ok: false, message: "Inicia sesión de nuevo." };
  const sub = await prisma.subscription.findUnique({ where: { userId }, select: { paddleSubscriptionId: true } });
  if (!sub) return { ok: false, message: "No tienes una suscripción." };
  try {
    const updated = await resumePaddleSubscription(sub.paddleSubscriptionId);
    await saveSubscription(updated, userId);
    await prisma.subscription.update({ where: { userId }, data: { cancelReason: null } });
  } catch {
    return { ok: false, message: ERROR };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Enlace de un solo uso al portal de Paddle (cambiar tarjeta o ver recibos). */
export async function portalUrlAction(kind: unknown): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  const userId = await sessionUserId();
  if (!userId) return { ok: false, message: "Inicia sesión de nuevo." };
  const sub = await prisma.subscription.findUnique({
    where: { userId },
    select: { paddleSubscriptionId: true, paddleCustomerId: true },
  });
  if (!sub) return { ok: false, message: "No tienes una suscripción." };
  try {
    const urls = await paddlePortalUrls(sub.paddleCustomerId, sub.paddleSubscriptionId);
    return { ok: true, url: kind === "payment" ? urls.updatePayment : urls.overview };
  } catch {
    return { ok: false, message: ERROR };
  }
}
