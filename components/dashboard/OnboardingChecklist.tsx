"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { QUICK_ADD_LINKS } from "@/components/dashboard/QuickAddFab";

export interface OnboardingProgress {
  hasExpense: boolean;
  hasIncome: boolean;
  hasWallet: boolean;
  hasBudget: boolean;
  hasReminder: boolean;
}

const DISMISS_KEY = "inverza-primeros-pasos-oculto";

/**
 * Primeros pasos: seis acciones cortas que se marcan solas con los datos
 * de la persona. Sin tour ni ventanas: cada paso es un enlace y el resto
 * se descubre usando la app. Se puede ocultar y desaparece al completarse.
 */
export default function OnboardingChecklist({
  progress,
  firstVisit = false,
}: {
  progress: OnboardingProgress;
  /** Sin movimientos todavía: siempre visible y con bienvenida. */
  firstVisit?: boolean;
}) {
  // null = aún no sabemos (servidor / primer render): no mostramos nada para
  // evitar un parpadeo si la persona ya lo había ocultado.
  const [hidden, setHidden] = useState<boolean | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISS_KEY) === "1";
      if (standalone) localStorage.setItem("inverza-instalada", "1");
    } catch {}
    let wasInstalled = standalone;
    try {
      wasInstalled ||= localStorage.getItem("inverza-instalada") === "1";
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInstalled(wasInstalled);
    setHidden(dismissed);
  }, []);

  const steps = [
    {
      done: progress.hasExpense,
      href: QUICK_ADD_LINKS.EXPENSE,
      title: "Anota un gasto",
      text: "Aunque sea un café.",
    },
    {
      done: progress.hasIncome,
      href: QUICK_ADD_LINKS.INCOME,
      title: "Registra un ingreso",
      text: "Tu salario o un pago.",
    },
    {
      done: progress.hasWallet,
      href: "/cuentas",
      title: "Agrega tu cuenta o tarjeta",
      text: "Para ver cuánto tienes.",
    },
    {
      done: progress.hasBudget,
      href: "/categorias",
      title: "Ponle un tope al mes",
      text: "Te avisamos si te acercas.",
    },
    {
      done: progress.hasReminder,
      href: "/recordatorios",
      title: "Crea un recordatorio",
      text: "La luz, la tarjeta, el alquiler.",
    },
    {
      done: installed,
      href: "/usar-como-app",
      title: "Llévala en tu teléfono",
      text: "Se instala en un minuto.",
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  if (hidden === null || (hidden && !firstVisit) || doneCount === steps.length)
    return null;

  const hide = () => {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {}
    setHidden(true);
  };

  return (
    <section
      aria-labelledby="primeros-pasos"
      className="rounded-3xl bg-gradient-to-br from-blue-50 to-accent-50 dark:from-blue-500/10 dark:to-accent-500/10 border border-blue-100 dark:border-blue-500/20 p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2
            id="primeros-pasos"
            className="text-lg font-bold text-slate-900 dark:text-slate-50"
          >
            {firstVisit ? "Te damos la bienvenida a Inverza" : "Primeros pasos"}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {doneCount} de {steps.length} listos. Lo demás lo vas descubriendo.
          </p>
        </div>
        {!firstVisit && (
          <button
            type="button"
            onClick={hide}
            className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg px-2 py-1"
          >
            Ocultar
          </button>
        )}
      </div>
      <div
        className="mt-3 h-1.5 rounded-full bg-white/70 dark:bg-slate-700 overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="h-full bg-blue-600 rounded-full transition-all"
          style={{ width: `${(doneCount / steps.length) * 100}%` }}
        />
      </div>
      <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {/* Pendientes primero; en el celular los hechos se ocultan para no alargar la tarjeta. */}
        {[...steps.filter((s) => !s.done), ...steps.filter((s) => s.done)].map((s) => (
          <li key={s.href} className={s.done ? "max-sm:hidden" : undefined}>
            <Link
              href={s.href}
              aria-label={`${s.title}${s.done ? " (hecho)" : ""}`}
              className={`flex items-center gap-3 rounded-2xl border p-3 transition-shadow ${
                s.done
                  ? "bg-white/60 dark:bg-slate-800/50 border-transparent"
                  : "bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:shadow-md"
              }`}
            >
              <span
                className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                  s.done
                    ? "bg-emerald-500 text-white"
                    : "border-2 border-blue-300 dark:border-blue-500/50"
                }`}
                aria-hidden="true"
              >
                {s.done ? "✓" : ""}
              </span>
              <span className="min-w-0">
                <span
                  className={`block text-sm font-semibold ${
                    s.done
                      ? "text-slate-400 dark:text-slate-500 line-through"
                      : "text-slate-800 dark:text-slate-100"
                  }`}
                >
                  {s.title}
                </span>
                {!s.done && (
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    {s.text}
                  </span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
