// Configuración de cobros con Paddle. Todo se lee al pedir la página (variables del Worker),
// no al compilar, así el mismo código sirve en prueba (sandbox) y en producción.
//
// Variables (wrangler.jsonc, son públicas por diseño de Paddle):
//   BILLING_ENABLED          "true" para exigir suscripción. Sin ella, la app sigue gratis para todos.
//   PADDLE_ENV               "sandbox" | "production"
//   PADDLE_CLIENT_TOKEN      token del lado del navegador (empieza con test_ o live_)
//   PADDLE_PRICE_ID          precio mensual CON prueba de 3 días (pri_...)
//   PADDLE_PRICE_ID_NO_TRIAL precio mensual SIN prueba, para quien vuelve después de cancelar
//   PADDLE_PRICE_ID_ANNUAL          precio anual CON prueba de 3 días
//   PADDLE_PRICE_ID_ANNUAL_NO_TRIAL precio anual SIN prueba
//   (sin los anuales, la pantalla de pago ofrece solo el mensual)
// Secretos (npx wrangler secret put ... — los carga el dueño, nunca en el repo):
//   PADDLE_API_KEY, PADDLE_WEBHOOK_SECRET

import type { PlanId } from "./plan";

export function billingEnabled(): boolean {
  return process.env.BILLING_ENABLED === "true";
}

/**
 * FREE_TRIAL_SINCE (AAAA-MM-DD, variable pública de wrangler.jsonc): día en que se lanzó la prueba
 * gratis sin tarjeta en ese entorno. Quien se registró antes cuenta su semana desde ese día.
 * Sin la variable, la semana cuenta solo desde el registro.
 */
export function freeTrialSince(): Date | null {
  const v = process.env.FREE_TRIAL_SINCE;
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  // Medianoche de Panamá (UTC−5) de ese día.
  const d = new Date(`${v}T05:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export type PaddleEnv = "sandbox" | "production";

export function paddleEnv(): PaddleEnv {
  return process.env.PADDLE_ENV === "production" ? "production" : "sandbox";
}

export function paddleApiBase(): string {
  // Solo para las pruebas E2E en local (un Paddle falso en 127.0.0.1). Nunca se pone en el Worker.
  const override = process.env.PADDLE_API_BASE;
  if (override && /^http:\/\/127\.0\.0\.1:\d+$/.test(override)) return override;
  return paddleEnv() === "production" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";
}

/** Lo que necesita el navegador para abrir el pago. null = cobros sin configurar. */
export function paddleClientConfig(withTrial: boolean) {
  const token = process.env.PADDLE_CLIENT_TOKEN;
  const priceId = withTrial ? process.env.PADDLE_PRICE_ID : process.env.PADDLE_PRICE_ID_NO_TRIAL || process.env.PADDLE_PRICE_ID;
  if (!token || !priceId) return null;
  // Sin respaldo entre los dos anuales: darle prueba a quien vuelve (o cobrar hoy a quien se le
  // prometió prueba) sería peor que no ofrecer el anual.
  const annualPriceId = (withTrial ? process.env.PADDLE_PRICE_ID_ANNUAL : process.env.PADDLE_PRICE_ID_ANNUAL_NO_TRIAL) || null;
  return { token, priceId, annualPriceId, env: paddleEnv() };
}

/** Los precios anuales configurados (con y sin prueba). */
export function annualPriceIds(): string[] {
  return [process.env.PADDLE_PRICE_ID_ANNUAL, process.env.PADDLE_PRICE_ID_ANNUAL_NO_TRIAL].filter((v): v is string => !!v);
}

export function planOfPrice(priceId: string | null | undefined): PlanId {
  return priceId && annualPriceIds().includes(priceId) ? "annual" : "monthly";
}
