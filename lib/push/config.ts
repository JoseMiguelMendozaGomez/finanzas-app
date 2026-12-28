// Módulo neutro: lo usan servidor y navegador.

/** Nombre de la variable con la clave pública VAPID (se lee en el servidor al pedir la página). */
export const VAPID_PUBLIC_ENV = "NEXT_PUBLIC_VAPID_PUBLIC_KEY";

/** Dueño de la suscripción de este navegador (localStorage): evita que otra cuenta la herede. */
export const PUSH_OWNER_KEY = "inverza-push-usuario";

/** Cada cuánto el navegador vuelve a confirmar su suscripción al servidor. */
export const PUSH_SYNC_EVERY_MS = 24 * 60 * 60 * 1000;
export const PUSH_SYNC_KEY = "inverza-push-sync";
