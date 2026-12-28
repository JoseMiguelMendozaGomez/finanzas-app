/**
 * Páginas que se guardan en el teléfono para abrir la app sin señal.
 * El service worker (public/sw.js) las descarga en segundo plano junto con
 * los archivos JS/CSS que necesitan para funcionar (anotar un gasto offline
 * requiere que el formulario cargue su código).
 */
export const OFFLINE_PAGES = [
  "/dashboard",
  "/dashboard?vista=gasto",
  "/dashboard?vista=ingreso",
  "/anotar",
  "/resumen",
  "/cuentas",
  "/categorias",
  "/metas",
  "/recordatorios",
  "/reportes",
];

/** Se vuelve a descargar como mucho cada 30 minutos por pestaña. */
export const PRECACHE_KEY = "inverza-precache-at";
export const PRECACHE_EVERY_MS = 30 * 60 * 1000;

/**
 * Borra las páginas guardadas (tienen datos financieros) dejando solo los
 * archivos estáticos y la pantalla "sin conexión". Se llama al ver el login o
 * la portada, que es a donde se llega al cerrar sesión.
 */
export async function clearPrivatePageCache() {
  try {
    sessionStorage.removeItem(PRECACHE_KEY);
  } catch {}
  if (typeof caches === "undefined") return;
  const keys = await caches.keys();
  await Promise.all(
    keys.map(async (name) => {
      const cache = await caches.open(name);
      const requests = await cache.keys();
      await Promise.all(
        requests
          .filter((r) => {
            const p = new URL(r.url).pathname;
            const isStatic = p.startsWith("/_next/static/") || p.startsWith("/icons/") || /\.(png|jpg|jpeg|svg|webp|ico|woff2?)$/.test(p);
            return !isStatic && p !== "/offline";
          })
          .map((r) => cache.delete(r))
      );
    })
  );
}
