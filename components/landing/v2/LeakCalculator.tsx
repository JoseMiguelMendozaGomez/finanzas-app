"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";

interface Leak {
  id: string;
  label: string;
  unit: string;
  /** Veces al mes por cada unidad (día = 30, semana ≈ 4.3). */
  perMonth: number;
  price: number;
  initial: number;
  max: number;
}

/** Ejemplos típicos; la persona ajusta cuántas veces. Los precios son referenciales. */
const LEAKS: Leak[] = [
  { id: "cafe", label: "Café o desayuno afuera", unit: "días a la semana", perMonth: 4.3, price: 3, initial: 4, max: 7 },
  { id: "delivery", label: "Delivery", unit: "veces a la semana", perMonth: 4.3, price: 14, initial: 2, max: 7 },
  { id: "taxi", label: "Taxi o Uber", unit: "viajes a la semana", perMonth: 4.3, price: 6, initial: 3, max: 14 },
  { id: "tienda", label: "Chucherías y sodas", unit: "días a la semana", perMonth: 4.3, price: 2.5, initial: 5, max: 7 },
];

const money = (n: number) =>
  "$" + Math.round(n).toLocaleString("en-US");

/** Calculadora de gastos hormiga: engancha antes de pedir la cuenta. No guarda nada. */
export default function LeakCalculator() {
  const [counts, setCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(LEAKS.map((l) => [l.id, l.initial]))
  );

  const monthly = LEAKS.reduce((sum, l) => sum + counts[l.id] * l.perMonth * l.price, 0);
  const yearly = monthly * 12;

  const change = (id: string, delta: number, max: number) =>
    setCounts((c) => ({ ...c, [id]: Math.min(max, Math.max(0, c[id] + delta)) }));

  return (
    <section id="calculadora" className="py-20 sm:py-28 px-5 sm:px-6 bg-white dark:bg-slate-900 scroll-mt-4">
      <div className="max-w-5xl mx-auto grid grid-cols-1 gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div className="min-w-0">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-accent-600 dark:text-accent-300">Haz la cuenta</p>
          <h2 className="mt-3 text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            Los gastitos que no ves
          </h2>
          <p className="mt-3 text-slate-600 dark:text-slate-400 text-lg">
            Ajusta cuántas veces te pasa. Es una estimación con precios de referencia.
          </p>

          <ul className="mt-8 space-y-3" data-leaks>
            {LEAKS.map((l) => (
              <li
                key={l.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{l.label}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {counts[l.id]} {l.unit} · ~${Number.isInteger(l.price) ? l.price : l.price.toFixed(2)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => change(l.id, -1, l.max)}
                    aria-label={`Menos: ${l.label}`}
                    className="w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-600 text-xl font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-6 text-center text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100" aria-live="polite">
                    {counts[l.id]}
                  </span>
                  <button
                    type="button"
                    onClick={() => change(l.id, 1, l.max)}
                    aria-label={`Más: ${l.label}`}
                    className="w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-600 text-xl font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative overflow-hidden min-w-0 rounded-[2rem] bg-gradient-to-br from-blue-700 via-blue-900 to-blue-950 p-7 sm:p-10 text-white shadow-2xl shadow-blue-900/30 text-center lg:text-left">
          <p className="text-blue-200 font-medium">Se te van al mes</p>
          <p className="mt-1 text-4xl sm:text-5xl font-bold tabular-nums" data-leak-monthly>
            {money(monthly)}
          </p>
          <p className="mt-6 text-blue-200 font-medium">Y al año</p>
          <p className="mt-1 text-5xl sm:text-7xl font-bold tabular-nums text-accent-300" data-leak-yearly>
            {money(yearly)}
          </p>
          <p className="mt-6 text-blue-100 leading-relaxed">
            No se trata de dejar el café. Se trata de <strong className="text-white">saberlo</strong> y decidir tú.
          </p>
          <Button
            href="/registro"
            size="lg"
            className="mt-7 w-full sm:w-auto bg-accent-400! text-slate-950! hover:bg-accent-300!"
          >
            Descubrir los míos gratis
          </Button>
        </div>
      </div>
    </section>
  );
}
