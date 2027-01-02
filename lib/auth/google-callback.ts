/** Cookie de sesión de Auth.js (con o sin "__Secure-", y partida en trozos ".0", ".1"). */
const SESSION_COOKIE = /^(__Secure-)?authjs\.session-token(\.\d+)?$/;

/**
 * Cabeceras de la vuelta de Google sin la sesión anterior del navegador.
 *
 * Si Auth.js recibe una sesión al volver de Google, entiende "agrega este Google a la cuenta
 * abierta" y lo une para siempre a esa cuenta, aunque el correo sea otro. Le basta con que la
 * cookie se pueda leer: también cuenta una sesión que la app ya no acepta (navegador cerrado sin
 * "Recordarme", sesiones cerradas en todos los dispositivos). Inverza no ofrece unir cuentas a
 * mano, así que entrar con Google siempre abre la cuenta de ese Google.
 */
export function headersWithoutSession(headers: Headers): Headers {
  const clean = new Headers(headers);
  const cookie = clean.get("cookie");
  if (!cookie) return clean;
  const kept = cookie.split(";").map((c) => c.trim()).filter((c) => c && !SESSION_COOKIE.test(c.split("=")[0]));
  if (kept.length) clean.set("cookie", kept.join("; "));
  else clean.delete("cookie");
  return clean;
}
