"use client";

import { useEffect, useRef, useState } from "react";

type TurnstileApi = {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
};

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loader: Promise<void> | null = null;

function loadTurnstile(): Promise<void> {
  const w = window as Window & { turnstile?: TurnstileApi };
  if (w.turnstile) return Promise.resolve();
  loader ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loader = null;
      reject(new Error("turnstile"));
    };
    document.head.appendChild(s);
  });
  return loader;
}

/**
 * Casilla de Cloudflare Turnstile. Agrega dentro del formulario el campo
 * oculto "cf-turnstile-response" que verifica el servidor. Cada envío gasta
 * el token: cambiar `resetSignal` (ej. el estado del formulario) lo renueva.
 */
export default function Turnstile({ siteKey, resetSignal }: { siteKey: string; resetSignal?: unknown }) {
  const ref = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadTurnstile()
      .then(() => {
        const api = (window as Window & { turnstile?: TurnstileApi }).turnstile;
        if (cancelled || !ref.current || !api) return;
        widgetId.current = api.render(ref.current, {
          sitekey: siteKey,
          language: "es",
          theme: "auto",
          // "flexible" necesita al menos 300 px; en celulares angostos se corta, así que se usa la compacta.
          size: ref.current.offsetWidth >= 300 ? "flexible" : "compact",
          "error-callback": () => setFailed(true),
        });
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      const api = (window as Window & { turnstile?: TurnstileApi }).turnstile;
      if (widgetId.current && api) api.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [siteKey]);

  useEffect(() => {
    const api = (window as Window & { turnstile?: TurnstileApi }).turnstile;
    if (widgetId.current && api) api.reset(widgetId.current);
  }, [resetSignal]);

  return (
    <div>
      <div ref={ref} className="min-h-[65px]" />
      {failed && (
        <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
          No cargó la verificación anti-robots. Revisa tu conexión o desactiva bloqueadores para este sitio y recarga la página.
        </p>
      )}
    </div>
  );
}
