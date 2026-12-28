"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

/**
 * Hoja de confirmación: sube desde abajo en el celular, centrada en computadora. Esc o tocar fuera la cierra.
 * Va en un portal a <body>: la animación de entrada de la página (transform) encerraría un `fixed`
 * dentro del contenido, y así queda también sobre el botón flotante (+).
 */
export default function BottomSheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    panel.current?.querySelector<HTMLElement>("button")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-900/40" onClick={onClose}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-sm bg-white dark:bg-slate-800 rounded-t-2xl sm:rounded-2xl shadow-xl p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6 space-y-3"
      >
        <div className="mx-auto h-1.5 w-10 rounded-full bg-slate-200 dark:bg-slate-600 sm:hidden" aria-hidden="true" />
        <h2 id="sheet-title" className="text-base font-semibold text-slate-900 dark:text-slate-50">
          {title}
        </h2>
        {children}
      </div>
    </div>,
    document.body
  );
}
