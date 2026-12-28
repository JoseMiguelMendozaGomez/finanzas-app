// Conexión con Paddle: firma de los webhooks, llamadas a la API y cómo se traduce una
// suscripción de Paddle a la fila que guardamos. Paddle es el vendedor oficial (merchant of
// record): guarda las tarjetas, cobra, reintenta y cobra impuestos. Aquí nunca pasa una tarjeta.
import { paddleApiBase } from "./config";

// ---------- Firma del webhook ----------
// Paddle manda la cabecera `Paddle-Signature: ts=1671552777;h1=<hex>` y firma `${ts}:${cuerpo}`
// con HMAC-SHA256 y el secreto del destino. Puede traer varios h1 mientras se rota el secreto.

const MAX_AGE_SECONDS = 5 * 60;

function parseSignature(header: string) {
  let ts = "";
  const h1: string[] = [];
  for (const part of header.split(";")) {
    const [k, v] = part.split("=", 2).map((s) => s?.trim());
    if (k === "ts" && v) ts = v;
    if (k === "h1" && v) h1.push(v.toLowerCase());
  }
  return { ts, h1 };
}

async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** true solo si la firma es de Paddle y tiene menos de 5 minutos. */
export async function verifyPaddleSignature(
  rawBody: string,
  header: string | null,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  if (!header || !secret) return false;
  const { ts, h1 } = parseSignature(header);
  const tsNum = Number(ts);
  if (!ts || !Number.isFinite(tsNum) || h1.length === 0) return false;
  if (Math.abs(nowSeconds - tsNum) > MAX_AGE_SECONDS) return false;
  const expected = await hmacHex(secret, `${ts}:${rawBody}`);
  return h1.some((h) => sameText(h, expected));
}

// ---------- Suscripción de Paddle → fila nuestra ----------

export type PaddleSubscription = {
  id: string;
  status: string;
  customer_id: string;
  updated_at: string;
  next_billed_at?: string | null;
  custom_data?: Record<string, unknown> | null;
  current_billing_period?: { starts_at: string; ends_at: string } | null;
  scheduled_change?: { action: string; effective_at: string } | null;
  items?: { price?: { id?: string } | null; trial_dates?: { starts_at: string; ends_at: string } | null }[];
};

export type SubscriptionFields = {
  paddleSubscriptionId: string;
  paddleCustomerId: string;
  status: string;
  priceId: string | null;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  cancelAt: Date | null;
  paddleUpdatedAt: Date;
};

const date = (v: string | null | undefined) => (v ? new Date(v) : null);

export function subscriptionFields(s: PaddleSubscription): SubscriptionFields {
  const item = s.items?.[0];
  const trialEnd = date(item?.trial_dates?.ends_at) ?? (s.status === "trialing" ? date(s.next_billed_at) : null);
  return {
    paddleSubscriptionId: s.id,
    paddleCustomerId: s.customer_id,
    status: s.status,
    priceId: item?.price?.id ?? null,
    trialEndsAt: trialEnd,
    currentPeriodEnd: date(s.current_billing_period?.ends_at) ?? date(s.next_billed_at),
    cancelAt: s.scheduled_change?.action === "cancel" ? date(s.scheduled_change.effective_at) : null,
    paddleUpdatedAt: new Date(s.updated_at),
  };
}

/** El userId que mandamos al abrir el pago (customData), si viene. */
export function userIdFromCustomData(s: PaddleSubscription): string | null {
  const v = s.custom_data?.userId;
  return typeof v === "string" && v.length > 0 && v.length <= 100 ? v : null;
}

// ---------- API ----------

export class PaddleError extends Error {}

export async function paddleApi<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const key = process.env.PADDLE_API_KEY;
  if (!key) throw new PaddleError("Falta PADDLE_API_KEY");
  const res = await fetch(paddleApiBase() + path, {
    method: init?.method ?? "GET",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!res.ok) {
    // Solo el código: la respuesta puede traer datos del cliente.
    throw new PaddleError(`Paddle respondió ${res.status} en ${path.split("/")[1]}`);
  }
  const json = (await res.json()) as { data: T };
  return json.data;
}

export const getPaddleSubscription = (id: string) => paddleApi<PaddleSubscription>(`/subscriptions/${encodeURIComponent(id)}`);

export async function getPaddleTransaction(id: string) {
  return paddleApi<{ id: string; subscription_id: string | null; custom_data?: Record<string, unknown> | null }>(
    `/transactions/${encodeURIComponent(id)}`,
  );
}

/** Cancela al final del periodo (sigue con todo hasta esa fecha) o ya mismo (al borrar la cuenta). */
export function cancelPaddleSubscription(id: string, when: "next_billing_period" | "immediately") {
  return paddleApi<PaddleSubscription>(`/subscriptions/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
    body: { effective_from: when },
  });
}

/** Quita una cancelación programada (se arrepintió antes de la fecha). */
export function resumePaddleSubscription(id: string) {
  return paddleApi<PaddleSubscription>(`/subscriptions/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: { scheduled_change: null },
  });
}

/** Enlaces del portal de Paddle (cambiar tarjeta, recibos) para esta suscripción. */
export async function paddlePortalUrls(customerId: string, subscriptionId: string) {
  const data = await paddleApi<{
    urls: {
      general: { overview: string };
      subscriptions: { id: string; update_subscription_payment_method: string }[];
    };
  }>(`/customers/${encodeURIComponent(customerId)}/portal-sessions`, {
    method: "POST",
    body: { subscription_ids: [subscriptionId] },
  });
  const sub = data.urls.subscriptions.find((s) => s.id === subscriptionId);
  return { overview: data.urls.general.overview, updatePayment: sub?.update_subscription_payment_method ?? data.urls.general.overview };
}
