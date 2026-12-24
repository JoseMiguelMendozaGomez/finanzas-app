"use client";

import { useEffect } from "react";

/**
 * Registra el service worker (public/sw.js) una vez montada la app.
 * No renderiza nada — solo efecto de registro.
 */
export default function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") {
      // En desarrollo los archivos de /_next/static no cambian de nombre y el caché
      // del service worker serviría código viejo: se quita el que hubiera quedado.
      navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()));
      if ("caches" in window) caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
      return;
    }
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Si falla el registro (ej. navegador sin soporte, modo privado
      // restrictivo), la app sigue funcionando normal — solo sin caché offline.
    });
  }, []);

  return null;
}
