import { clientIp } from "@/lib/security/rate-limit";

/**
 * Cloudflare Turnstile: la casilla "no soy un robot" del registro y de
 * "olvidé mi contraseña". Se activa solo cuando están las dos claves
 * (TURNSTILE_SITE_KEY en vars de wrangler, TURNSTILE_SECRET_KEY como secreto);
 * sin ellas los formularios funcionan como antes.
 */
export const TURNSTILE_FIELD = "cf-turnstile-response";
export const TURNSTILE_FAILED_MESSAGE =
  "No pudimos comprobar que no eres un robot. Espera a que aparezca la marca verde e intenta de nuevo.";

export function turnstileSiteKey(): string | null {
  return process.env.TURNSTILE_SITE_KEY || null;
}

function turnstileEnabled() {
  return Boolean(process.env.TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY);
}

export async function verifyTurnstile(formData: FormData): Promise<boolean> {
  if (!turnstileEnabled()) return true;
  const token = formData.get(TURNSTILE_FIELD);
  if (typeof token !== "string" || !token || token.length > 2048) return false;

  const body = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY!, response: token });
  const ip = await clientIp();
  if (ip && !ip.includes(":")) body.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
