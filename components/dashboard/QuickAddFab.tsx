"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/** Enlaces para registrar un movimiento desde cualquier página del dashboard. */
export const QUICK_ADD_LINKS = {
  EXPENSE: "/dashboard?vista=gasto",
  INCOME: "/dashboard?vista=ingreso",
  /** Pantalla de 1-2 toques con favoritos (la usa el "+" del celular). */
  FAST: "/anotar",
} as const;

/**
 * Botón flotante "+" (solo celular): abre dos opciones, Gasto e Ingreso.
 * Se oculta cuando ya estás registrando un movimiento.
 */
export default function QuickAddFab() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);

  // Cerrar al cambiar de página.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(false);
  }, [pathname, searchParams]);

  if ((pathname === "/dashboard" && searchParams.get("vista")) || pathname === QUICK_ADD_LINKS.FAST) return null;

  return (
    <div className="lg:hidden print:hidden">
      {open && (
        <button
          type="button"
          aria-label="Cerrar"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/20 backdrop-blur-[1px] animate-fade-in"
        />
      )}
      <div className="fixed right-4 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] z-40 flex flex-col items-end gap-3">
        {open && (
          <div className="flex flex-col items-end gap-2 animate-fade-up">
            <Link
              href={QUICK_ADD_LINKS.INCOME}
              className="flex items-center gap-2 pl-4 pr-3 h-11 rounded-full bg-white dark:bg-slate-800 shadow-lg border border-slate-100 dark:border-slate-700 text-sm font-semibold text-emerald-700 dark:text-emerald-400"
            >
              Ingreso
              <span className="w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-500/15 flex items-center justify-center" aria-hidden="true">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </span>
            </Link>
            <Link
              href={QUICK_ADD_LINKS.FAST}
              className="flex items-center gap-2 pl-4 pr-3 h-11 rounded-full bg-white dark:bg-slate-800 shadow-lg border border-slate-100 dark:border-slate-700 text-sm font-semibold text-red-700 dark:text-red-400"
            >
              Gasto
              <span className="w-7 h-7 rounded-full bg-red-50 dark:bg-red-500/15 flex items-center justify-center" aria-hidden="true">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                </svg>
              </span>
            </Link>
          </div>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          data-tour="anotar"
          aria-expanded={open}
          aria-label={open ? "Cerrar menú de nuevo movimiento" : "Agregar movimiento"}
          className="w-14 h-14 rounded-full bg-blue-600 text-white shadow-xl shadow-blue-600/30 flex items-center justify-center active:scale-95 transition-transform"
        >
          <svg
            className={`w-6 h-6 transition-transform duration-200 ${open ? "rotate-45" : ""}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.25} d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </div>
    </div>
  );
}
