import { cookies } from "next/headers";

/**
 * Sin "Recordarme", la sesión debe terminar al cerrar el navegador. La cookie de
 * Auth.js siempre se guarda con fecha de vencimiento, así que se acompaña de esta
 * cookie sin fecha (el navegador la borra al cerrarse): si falta, la sesión corta
 * ya no vale.
 */
export const BROWSER_SESSION_COOKIE = "inverza-sesion";

export async function markBrowserSession() {
  (await cookies()).set(BROWSER_SESSION_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}

/** ¿Sigue abierta la sesión del navegador? Fuera de una petición se da por sí. */
export async function hasBrowserSession() {
  try {
    return Boolean((await cookies()).get(BROWSER_SESSION_COOKIE));
  } catch {
    return true;
  }
}
