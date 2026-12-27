// Service worker de Inverza — Fase 1 de soporte offline.
//
// Qué SÍ hace: cachea el "shell" de la app (HTML de páginas visitadas +
// assets estáticos) a medida que se navega online, para que abrir la app
// sin señal siga mostrando la última versión vista en vez de un error de
// red. También sirve /offline cuando una navegación nueva falla y no hay
// nada en caché para esa ruta.
//
// Qué NO hace: no cachea ni intercepta llamadas a Server Actions ni a
// rutas /api — esas siempre van a la red. Si fallan por falta de conexión,
// el código de la app (ver lib/offline/) las encola en IndexedDB y las
// reintenta cuando vuelve la señal.

// v2: al activarse borra el caché v1, que podía guardar respuestas con error.
// v4: la red tiene 6 s para responder una página; si no, se usa la copia guardada.
// v5: guarda las páginas principales al entrar (mensaje "precache") con su JS y CSS,
//     y nunca guarda una página que terminó redirigiendo (ej. al login).
const CACHE_VERSION = "inverza-v5";
const NETWORK_TIMEOUT_MS = 6000;

/** fetch con límite de tiempo: con señal débil no deja la app esperando indefinidamente. */
function fetchWithTimeout(request) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), NETWORK_TIMEOUT_MS);
    fetch(request).then(
      (r) => { clearTimeout(timer); resolve(r); },
      (e) => { clearTimeout(timer); reject(e); }
    );
  });
}
const OFFLINE_URL = "/offline";

const PRECACHE_URLS = [OFFLINE_URL, "/icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

/**
 * Guarda una página (con la sesión del navegador) y los archivos de
 * /_next/static que su HTML menciona, para que cargue completa sin red.
 */
const ASSET_RE = /\/_next\/static\/[A-Za-z0-9_\-./~%]+/g;

async function precachePage(cache, path) {
  const response = await fetch(path, { credentials: "same-origin" });
  if (!response.ok || response.redirected) return;
  await cache.put(path, response.clone());
  const html = await response.text();
  const assets = new Set(html.match(ASSET_RE) || []);
  for (const asset of assets) {
    if (await cache.match(asset)) continue;
    const r = await fetch(asset).catch(() => null);
    if (r && r.ok) await cache.put(asset, r);
  }
}

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type !== "precache" || !Array.isArray(data.urls)) return;
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      // Una por una: no satura la red ni el servidor.
      for (const url of data.urls) {
        if (typeof url !== "string" || !url.startsWith("/")) continue;
        await precachePage(cache, url).catch(() => {});
      }
    })
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    /\.(png|jpg|jpeg|svg|webp|ico|woff2?)$/.test(url.pathname)
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return; // Server Actions van siempre a la red

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // ej. /api/avatar — siempre en vivo

  // Navegación (HTML de página): red primero, caché como respaldo.
  if (request.mode === "navigate") {
    event.respondWith(
      fetchWithTimeout(request)
        .then((response) => {
          // Solo se guarda una página que cargó bien; nunca un error 4xx/5xx
          // ni una redirección (la sesión venció y mandó al login).
          if (response.ok && !response.redirected) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request, { ignoreVary: true });
          if (cached) return cached;
          // Sin copia guardada: se espera a la red normal antes de mostrar "sin conexión".
          try {
            return await fetch(request);
          } catch {
            return caches.match(OFFLINE_URL);
          }
        })
    );
    return;
  }

  // Assets estáticos: caché primero (no cambian de contenido por hash),
  // se completa el caché la primera vez que se piden online.
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
  }
});
