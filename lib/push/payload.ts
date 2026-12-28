// Contenido de un aviso push. Módulo puro: lo usan el servidor y las pruebas.

export interface PushPayload {
  title: string;
  body: string;
  /** Ruta de la app (siempre relativa, mismo origen). */
  url: string;
  /** Avisos con el mismo tag se reemplazan en vez de apilarse. */
  tag?: string;
}

export const MAX_TITLE = 80;
export const MAX_BODY = 200;
const DEFAULT_URL = "/dashboard";

/** Texto plano: sin etiquetas HTML ni caracteres de control, recortado. */
export function plainText(value: string, max: number): string {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/[<>]/g, "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** Solo rutas internas ("/recordatorios"); cualquier otra cosa → dashboard. */
export function safeUrl(url: string): string {
  if (!url.startsWith("/") || url.startsWith("//") || url.includes("\\")) return DEFAULT_URL;
  try {
    const parsed = new URL(url, "https://inverza.invalid");
    return parsed.origin === "https://inverza.invalid" ? parsed.pathname + parsed.search : DEFAULT_URL;
  } catch {
    return DEFAULT_URL;
  }
}

export function buildPayload(p: PushPayload): PushPayload {
  return {
    title: plainText(p.title, MAX_TITLE) || "Inverza",
    body: plainText(p.body, MAX_BODY),
    url: safeUrl(p.url),
    ...(p.tag ? { tag: plainText(p.tag, 64) } : {}),
  };
}
