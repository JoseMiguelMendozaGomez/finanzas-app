// Campos sueltos de una captura: últimos 4 dígitos de la tarjeta y hora de la compra.

/** "Visa ••1234", "BAC 4321", "xxxx-xxxx-xxxx-9876" → "1234" (los últimos 4 dígitos). */
export function extractLast4(card: unknown): string | null {
  if (typeof card !== "string" || card.length > 80) return null;
  const m = /(\d{4})\D*$/.exec(card);
  return m ? m[1] : null;
}

const MAX_PAST_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_FUTURE_MS = 10 * 60 * 1000;

/**
 * Hora de la compra. Acepta ISO 8601 o época (segundos o milisegundos). Si no se entiende
 * (p. ej. "27 dic 2026, 3:45 p. m." en el idioma del iPhone) o está fuera de [-7 días, +10 min],
 * usa la hora de llegada: el atajo de Apple Pay corre en el momento de pagar.
 */
export function parseCaptureTime(at: unknown, now: Date): Date {
  let ms: number | null = null;
  if (typeof at === "number" && Number.isFinite(at)) ms = at < 1e12 ? at * 1000 : at;
  else if (typeof at === "string" && at.length <= 60 && /^\d{4}-\d{2}-\d{2}/.test(at.trim())) {
    const parsed = Date.parse(at.trim());
    ms = Number.isNaN(parsed) ? null : parsed;
  }
  if (ms === null) return now;
  const diff = ms - now.getTime();
  return diff < -MAX_PAST_MS || diff > MAX_FUTURE_MS ? now : new Date(ms);
}
