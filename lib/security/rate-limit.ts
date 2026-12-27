import { headers } from "next/headers";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Límite de intentos por IP con el limitador de Cloudflare Workers
 * (bindings "ratelimits" en wrangler.jsonc). Complementa el bloqueo por
 * cuenta: frena a quien prueba muchas cuentas o crea cuentas en masa.
 *
 * - AUTH_LIMITER: entrar (10 por minuto por IP).
 * - FORMS_LIMITER: registro, recuperar contraseña y reenviar verificación (5 por minuto por IP).
 *
 * Fuera de Cloudflare (next dev) o si el limitador falla, deja pasar: nunca
 * debe impedir entrar por un problema propio.
 */
export type LimiterName = "AUTH_LIMITER" | "FORMS_LIMITER";
type Limiter = { limit(options: { key: string }): Promise<{ success: boolean }> };

export const TOO_MANY_MESSAGE = "Demasiados intentos desde tu conexión. Espera un minuto e intenta de nuevo.";

export async function clientIp(): Promise<string | null> {
  const h = await headers();
  const ip = h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  if (!ip) return null;
  // IPv6: cada conexión doméstica tiene un bloque /64 entero; se cuenta el bloque.
  return ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
}

export async function allowRequest(name: LimiterName, action: string): Promise<boolean> {
  const ip = await clientIp();
  if (!ip) return true;
  let limiter: Limiter | undefined;
  try {
    limiter = (getCloudflareContext().env as unknown as Record<string, Limiter | undefined>)[name];
  } catch {
    return true;
  }
  if (!limiter) return true;
  try {
    return (await limiter.limit({ key: `${action}:${ip}` })).success;
  } catch {
    return true;
  }
}
