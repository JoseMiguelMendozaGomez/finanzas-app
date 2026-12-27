"use client";

import { useEffect } from "react";
import { OFFLINE_PAGES, PRECACHE_EVERY_MS, PRECACHE_KEY } from "@/lib/offline/page-cache";

/**
 * Dentro de la app (con sesión):
 * - Con señal, pide al service worker guardar las páginas principales para
 *   poder abrirlas sin internet.
 * - Sin señal, los enlaces cargan la página guardada (navegación completa) en
 *   vez de pedirle datos al servidor, que no respondería.
 */
export default function OfflinePages() {
  useEffect(() => {
    const sw = navigator.serviceWorker;
    if (!sw) return;

    const precache = () => {
      if (!navigator.onLine || !sw.controller) return;
      try {
        const last = Number(sessionStorage.getItem(PRECACHE_KEY) || 0);
        if (Date.now() - last < PRECACHE_EVERY_MS) return;
        sessionStorage.setItem(PRECACHE_KEY, String(Date.now()));
      } catch {}
      sw.controller.postMessage({ type: "precache", urls: OFFLINE_PAGES });
    };
    precache();
    sw.addEventListener("controllerchange", precache);
    window.addEventListener("online", precache);

    const onClick = (e: MouseEvent) => {
      if (navigator.onLine || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href);
      if (url.origin !== location.origin || url.href === location.href) return;
      e.preventDefault();
      e.stopPropagation(); // evita la navegación interna de Next, que necesita red
      location.assign(url.href);
    };
    document.addEventListener("click", onClick, true);

    return () => {
      sw.removeEventListener("controllerchange", precache);
      window.removeEventListener("online", precache);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  return null;
}
