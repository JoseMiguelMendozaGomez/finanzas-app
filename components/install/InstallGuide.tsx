"use client";

import { useEffect, useState } from "react";
import { INSTALL_PROMPT_EVENT } from "@/lib/install-prompt";

type Platform = "ios" | "android";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
declare global {
  interface Window {
    __inverzaInstall?: BeforeInstallPromptEvent | null;
  }
}

const GUIDES: Record<Platform, { label: string; browser: string; video: string; poster: string; steps: React.ReactNode[]; tip: React.ReactNode }> = {
  ios: {
    label: "iPhone",
    browser: "Safari",
    video: "/api/video/inverza-ios.mp4?v=2",
    poster: "/videos/inverza-ios.jpg?v=2",
    steps: [
      <>Abre Inverza en <strong>Safari</strong>. En otros navegadores no aparece la opción.</>,
      <>Toca el botón <strong>Compartir</strong> (el cuadrito con la flecha hacia arriba). Si no lo ves, toca <strong>⋯</strong> y luego <strong>Compartir</strong>.</>,
      <>Baja en la lista y toca <strong>«Agregar a pantalla de inicio»</strong>.</>,
      <>Toca <strong>«Agregar»</strong>. Si aparece <strong>«Abrir como app web»</strong>, déjalo activado.</>,
      <>Abre Inverza desde el ícono nuevo en tu pantalla de inicio.</>,
    ],
    tip: <>Las notificaciones en iPhone funcionan solo con la app instalada y con iOS 16.4 o más nuevo.</>,
  },
  android: {
    label: "Android",
    browser: "Chrome",
    video: "/api/video/inverza-android.mp4?v=2",
    poster: "/videos/inverza-android.jpg?v=2",
    steps: [
      <>Abre Inverza en <strong>Chrome</strong>. Si abajo aparece un aviso de <strong>«Instalar»</strong>, también sirve.</>,
      <>Toca los <strong>tres puntos ⋮</strong> arriba a la derecha.</>,
      <>Toca <strong>«Instalar app»</strong>. En algunos teléfonos dice <strong>«Agregar a la pantalla principal»</strong>.</>,
      <>Confirma con <strong>«Instalar»</strong>.</>,
      <>Abre Inverza desde el ícono nuevo en tu pantalla de inicio.</>,
    ],
    tip: <>Con Samsung Internet también se puede: menú ☰ → «Agregar página a» → «Pantalla de inicio».</>,
  },
};

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  // iPadOS se presenta como Mac, pero con pantalla táctil.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return "android";
}

export default function InstallGuide() {
  const [platform, setPlatform] = useState<Platform>("android");
  const [standalone, setStandalone] = useState(false);
  const [canPrompt, setCanPrompt] = useState(false);
  const [installMsg, setInstallMsg] = useState<string | null>(null);

  useEffect(() => {
    // Valores que solo existen en el navegador: se leen al montar.
    /* eslint-disable react-hooks/set-state-in-effect */
    setPlatform(detectPlatform());
    setStandalone(
      window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true ||
        /InverzaApp/.test(navigator.userAgent)
    );
    setCanPrompt(Boolean(window.__inverzaInstall));
    /* eslint-enable react-hooks/set-state-in-effect */
    const onReady = () => setCanPrompt(true);
    window.addEventListener(INSTALL_PROMPT_EVENT, onReady);
    return () => window.removeEventListener(INSTALL_PROMPT_EVENT, onReady);
  }, []);

  async function install() {
    const ev = window.__inverzaInstall;
    if (!ev) return;
    await ev.prompt();
    const { outcome } = await ev.userChoice;
    window.__inverzaInstall = null;
    setCanPrompt(false);
    setInstallMsg(outcome === "accepted" ? "¡Listo! Busca el ícono de Inverza en tu pantalla de inicio." : "No pasa nada: puedes instalarla cuando quieras desde aquí.");
  }

  const guide = GUIDES[platform];

  return (
    <div className="space-y-5">
      {standalone ? (
        <div className="rounded-2xl border px-4 py-3 text-sm bg-emerald-50 border-emerald-100 text-emerald-800 dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:text-emerald-300" role="status">
          Ya estás usando Inverza como app. Si quieres instalarla en otro teléfono, aquí están los pasos.
        </div>
      ) : canPrompt ? (
        <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-blue-800 text-white p-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
          <div>
            <p className="font-semibold">Tu navegador puede instalar Inverza ahora mismo</p>
            <p className="text-sm text-white/80">Un toque y queda en tu pantalla de inicio.</p>
          </div>
          <button type="button" onClick={install} className="shrink-0 py-2.5 px-5 rounded-xl bg-white text-blue-700 font-semibold hover:bg-blue-50 transition-colors">
            Instalar app
          </button>
        </div>
      ) : null}
      {installMsg && (
        <p className="text-sm text-slate-600 dark:text-slate-300" role="status">{installMsg}</p>
      )}

      <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1" role="tablist" aria-label="Tipo de teléfono">
        {(Object.keys(GUIDES) as Platform[]).map((p) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={platform === p}
            onClick={() => setPlatform(p)}
            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-colors ${
              platform === p ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`}
          >
            {GUIDES[p].label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,340px)_1fr] items-start" role="tabpanel">
        <div className="mx-auto w-full max-w-[340px]">
          <video
            key={guide.video}
            src={guide.video}
            poster={guide.poster}
            controls
            playsInline
            preload="metadata"
            className="w-full aspect-[9/16] rounded-3xl shadow-lg bg-slate-100 dark:bg-slate-800"
          >
            Tu navegador no puede reproducir este video.
          </video>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-5 sm:p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Instálala en tu {guide.label} con {guide.browser}
          </h2>
          <ol className="mt-4 space-y-4">
            {guide.steps.map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className="shrink-0 w-7 h-7 rounded-full bg-blue-600 text-white text-sm font-bold flex items-center justify-center">{i + 1}</span>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-0.5">{s}</p>
              </li>
            ))}
          </ol>
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-700 space-y-2 text-sm text-slate-500 dark:text-slate-400">
            <p>{guide.tip}</p>
            <p>Instalada, Inverza se abre a pantalla completa y te deja anotar gastos aunque no tengas señal: se guardan y se suben solos cuando vuelve el internet.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
