"use client";

import { useEffect, useRef, useState } from "react";
import { resizeImageFile } from "@/lib/utils/image";

/**
 * Foto del recibo: abre la cámara en el celular, reduce la foto en el navegador
 * (~200 KB) y la deja en el campo `receipt` del formulario.
 */
export default function ReceiptInput({
  id,
  existingUrl,
  resetKey,
}: {
  id: string;
  /** Foto ya guardada (al editar). */
  existingUrl?: string | null;
  /** Cambia tras guardar, para vaciar la vista previa. */
  resetKey?: unknown;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remove, setRemove] = useState(false);

  // Tras guardar, el formulario se vacía: también la vista previa.
  const [lastReset, setLastReset] = useState(resetKey);
  if (resetKey !== lastReset) {
    setLastReset(resetKey);
    setPreview(null);
    setRemove(false);
  }

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    setError(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Elige una imagen.");
      input.value = "";
      return;
    }
    setBusy(true);
    try {
      const blob = await resizeImageFile(file, 1400, 0.72);
      const small = new File([blob], "recibo.jpg", { type: "image/jpeg" });
      const dt = new DataTransfer();
      dt.items.add(small);
      input.files = dt.files;
      setPreview(URL.createObjectURL(small));
      setRemove(false);
    } catch {
      setError("No se pudo leer la foto.");
      input.value = "";
    } finally {
      setBusy(false);
    }
  }

  function clear() {
    if (inputRef.current) inputRef.current.value = "";
    setPreview(null);
  }

  const shown = preview ?? (existingUrl && !remove ? existingUrl : null);

  return (
    <div>
      <span className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">Foto del recibo (opcional)</span>
      <div className="flex items-center gap-3 flex-wrap">
        {shown && (
          <a href={shown} target="_blank" rel="noreferrer" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shown} alt="Recibo" className="w-16 h-16 object-cover rounded-xl border border-slate-200 dark:border-slate-700" />
          </a>
        )}
        <label
          htmlFor={id}
          className="inline-flex items-center gap-2 h-9 px-3.5 rounded-xl text-sm font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" />
          </svg>
          {busy ? "Procesando..." : shown ? "Cambiar foto" : "Tomar o elegir foto"}
        </label>
        <input ref={inputRef} id={id} name="receipt" type="file" accept="image/*" onChange={onPick} className="sr-only" />
        {preview && (
          <button type="button" onClick={clear} className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-red-600">
            Quitar
          </button>
        )}
        {!preview && existingUrl && (
          <label className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 cursor-pointer">
            <input type="checkbox" name="removeReceipt" checked={remove} onChange={(e) => setRemove(e.target.checked)} className="w-4 h-4 rounded" />
            Borrar foto
          </label>
        )}
      </div>
      {error && <p className="text-xs text-red-600 dark:text-red-400 mt-1.5">{error}</p>}
    </div>
  );
}
