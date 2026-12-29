"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Recorrido guiado de 5 pasos sobre la app real: resalta un elemento (con data-tour="…")
 * y muestra una nube de texto corta. Se puede omitir. Aparece una sola vez por dispositivo
 * y solo en el primer contacto (sin movimientos todavía).
 */
const DONE_KEY = "inverza-recorrido-v1";

const STEPS = [
  { target: "anotar", title: "Anota en segundos", text: "Toca aquí para registrar un gasto o un ingreso. Aunque sea un café." },
  { target: "menu", title: "Todo en un lugar", text: "Aquí están tus cuentas, metas de ahorro, presupuestos y reportes." },
  { target: "ocultar", title: "Modo discreto", text: "Oculta tus montos con un toque cuando alguien mire tu pantalla." },
  { target: "recordatorios", title: "Que no se te pase un pago", text: "Crea recordatorios de la luz, la tarjeta o el alquiler y te avisamos." },
  { target: "perfil", title: "Tu cuenta", text: "Activa las notificaciones y el aviso de la noche para no olvidar anotar." },
] as const;

const PAD = 6; // aire alrededor del elemento resaltado
const GAP = 12; // distancia entre el elemento y la nube
const BUBBLE_W = 320;

type Box = { top: number; left: number; width: number; height: number };

/** El primer elemento visible con ese data-tour (en celular y computadora cambian de lugar). */
function findTarget(id: string): Box | null {
  for (const el of Array.from(document.querySelectorAll(`[data-tour="${id}"]`))) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return { top: r.top, left: r.left, width: r.width, height: r.height };
  }
  return null;
}

export default function GuidedTour({ enabled }: { enabled: boolean }) {
  const [step, setStep] = useState<number | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [vw, setVw] = useState(0);
  const [vh, setVh] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let done = false;
    try {
      done = localStorage.getItem(DONE_KEY) === "1";
    } catch {}
    if (done) return;
    // Un respiro para que la pantalla termine de pintarse antes de empezar.
    const t = setTimeout(() => setStep(0), 600);
    return () => clearTimeout(t);
  }, [enabled]);

  const measure = useCallback(() => {
    if (step === null) return;
    setVw(window.innerWidth);
    setVh(window.innerHeight);
    setBox(findTarget(STEPS[step].target));
  }, [step]);

  useEffect(() => {
    if (step === null) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [step, measure]);

  const finish = useCallback(() => {
    try {
      localStorage.setItem(DONE_KEY, "1");
    } catch {}
    setStep(null);
  }, []);

  useEffect(() => {
    if (step === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, finish]);

  if (step === null || !vw) return null;
  const s = STEPS[step];
  const last = step === STEPS.length - 1;
  const width = Math.min(BUBBLE_W, vw - 32);

  // La nube va debajo del elemento si cabe; si no, encima. Sin elemento visible, al centro.
  let bubble: React.CSSProperties;
  if (box) {
    const H = 190; // alto aproximado de la nube
    const below = box.top + box.height + PAD + GAP;
    const above = box.top - PAD - GAP;
    const right = box.left + box.width + PAD + GAP;
    const left = Math.max(16, Math.min(box.left + box.width / 2 - width / 2, vw - width - 16));
    const midTop = Math.max(16, Math.min(box.top + box.height / 2 - H / 2, vh - H - 16));
    if (below + H < vh) bubble = { top: below, left, width };
    else if (above - H > 0) bubble = { bottom: vh - above, left, width };
    // Elementos muy altos (el menú lateral en computadora): la nube va al costado.
    else if (right + width + 16 < vw) bubble = { top: midTop, left: right, width };
    else if (box.left - PAD - GAP - width > 16) bubble = { top: midTop, left: box.left - PAD - GAP - width, width };
    else bubble = { bottom: 16, left: (vw - width) / 2, width };
  } else {
    bubble = { top: "50%", left: "50%", width, transform: "translate(-50%, -50%)" };
  }

  // Portal al <body>: dentro de la página, la animación de entrada (transform) correría las posiciones fijas.
  return createPortal(
    <div data-tour-overlay className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {/* Bloquea toques en la app mientras dura el recorrido. */}
      <div className="absolute inset-0" />
      {box ? (
        <div
          aria-hidden="true"
          className="absolute rounded-2xl ring-2 ring-accent-400 transition-all duration-300 pointer-events-none"
          style={{
            top: box.top - PAD,
            left: box.left - PAD,
            width: box.width + PAD * 2,
            height: box.height + PAD * 2,
            boxShadow: "0 0 0 9999px rgba(20, 10, 30, 0.6)",
          }}
        />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 bg-[rgba(20,10,30,0.6)]" />
      )}

      <div
        data-tour-bubble
        className="absolute rounded-2xl bg-white dark:bg-slate-800 shadow-2xl p-5 animate-fade-in"
        style={bubble}
      >
        <p className="text-xs font-semibold text-blue-600 dark:text-blue-300">
          Paso {step + 1} de {STEPS.length}
        </p>
        <h2 id="tour-title" className="mt-1 text-base font-bold text-slate-900 dark:text-slate-50">
          {s.title}
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{s.text}</p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <button
            type="button"
            data-tour-skip
            onClick={finish}
            className="text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            Omitir
          </button>
          <div className="flex items-center gap-3">
            <span className="flex gap-1" aria-hidden="true">
              {STEPS.map((_, i) => (
                <span key={i} className={`h-1.5 rounded-full transition-all ${i === step ? "w-4 bg-blue-600" : "w-1.5 bg-slate-300 dark:bg-slate-600"}`} />
              ))}
            </span>
            <button
              type="button"
              data-tour-next
              autoFocus
              onClick={() => (last ? finish() : setStep(step + 1))}
              className="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
            >
              {last ? "¡Listo!" : "Siguiente"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
