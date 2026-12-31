"use client";

import { useState, useSyncExternalStore } from "react";
import { chromeIntentUrl, detectInAppBrowser, isAndroid } from "@/lib/in-app-browser";

const DISMISS_KEY = "inverza-inapp-dismissed";

const noSubscribe = () => () => {};

function wasDismissed(): boolean {
  try {
    return !!sessionStorage.getItem(DISMISS_KEY);
  } catch {
    return false;
  }
}

/** Solo en el navegador: en el servidor no hay user agent del cliente (se pinta null y luego el aviso). */
function useInAppBrowser() {
  const ua = useSyncExternalStore(noSubscribe, () => navigator.userAgent, () => "");
  const dismissedAtLoad = useSyncExternalStore(noSubscribe, wasDismissed, () => true);
  const app = dismissedAtLoad ? null : detectInAppBrowser(ua);
  return { app, android: isAndroid(ua) };
}

/**
 * Aviso para quien abre Inverza desde el navegador interno de TikTok, Instagram o Facebook:
 * ahí no se puede instalar la app, Google no deja iniciar sesión y la sesión se pierde al cerrar.
 * En Android ofrece abrir en Chrome; en iPhone, copiar el enlace y abrirlo en Safari.
 */
export default function InAppBrowserNotice() {
  const { app, android } = useInAppBrowser();
  const [closed, setClosed] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!app || closed) return null;

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // nada
    }
    setClosed(true);
  };

  const copy = async () => {
    const url = location.href;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("Copia este enlace y ábrelo en Safari:", url);
    }
    setCopied(true);
  };

  const intent = android ? chromeIntentUrl(location.href) : null;

  return (
    <div
      role="region"
      aria-label="Abrir en el navegador"
      data-inapp-notice
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-[60] rounded-2xl bg-slate-900 text-white shadow-2xl ring-1 ring-white/10 p-4"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Cerrar aviso"
        className="absolute top-2 right-2 h-8 w-8 rounded-full text-slate-300 hover:bg-white/10"
      >
        ✕
      </button>
      <p className="pr-8 text-sm font-semibold">Estás en el navegador de {app}</p>
      <p className="mt-1 pr-2 text-sm text-slate-300 leading-snug">
        Ábrela en {android ? "Chrome" : "Safari"} para entrar con Google, instalar la app y no perder tu sesión al cerrarla.
      </p>
      <div className="mt-3 flex gap-2">
        {intent ? (
          <a
            href={intent}
            className="flex-1 rounded-xl bg-accent-400 py-2.5 text-center text-sm font-semibold text-slate-950"
          >
            Abrir en Chrome
          </a>
        ) : (
          <button
            type="button"
            onClick={copy}
            className="flex-1 rounded-xl bg-accent-400 py-2.5 text-center text-sm font-semibold text-slate-950"
          >
            {copied ? "Enlace copiado" : "Copiar enlace"}
          </button>
        )}
      </div>
      {!android && (
        <p className="mt-2 text-xs text-slate-400">
          {copied
            ? "Ahora abre Safari, pega el enlace en la barra y listo."
            : "O toca ••• arriba a la derecha y elige «Abrir en el navegador»."}
        </p>
      )}
    </div>
  );
}
