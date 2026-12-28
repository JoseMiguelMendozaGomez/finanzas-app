// Servicios de push de los navegadores. El servidor solo envía a estos: así nadie puede usar
// Inverza para mandar pedidos a cualquier dirección (una suscripción la escribe el cliente).
// Módulo puro: lo usan la validación, el envío y las pruebas.

const EXACT = new Set([
  "fcm.googleapis.com", // Chrome, Edge (Chromium), Samsung Internet, Opera, Brave
  "android.googleapis.com",
  "updates.push.services.mozilla.com", // Firefox
  "push.services.mozilla.com",
  "web.push.apple.com", // Safari e iPhone/iPad (app instalada)
]);
const SUFFIXES = [".push.apple.com", ".notify.windows.com"];

/**
 * Solo para pruebas locales: un host extra permitido (p. ej. "127.0.0.1:9", un puerto cerrado).
 * No existe en wrangler.jsonc; nunca configurarlo en producción.
 */
const testHost = () => process.env.PUSH_TEST_HOST || null;

export function isAllowedPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  if (testHost() && url.host === testHost()) return true;
  if (url.port) return false;
  const host = url.hostname.toLowerCase();
  return EXACT.has(host) || SUFFIXES.some((s) => host.endsWith(s) && host.length > s.length);
}
