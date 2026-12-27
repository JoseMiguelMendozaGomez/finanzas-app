"use client";

import { useActionState, useEffect, useRef } from "react";
import { sendFeedbackAction, type FeedbackState } from "@/features/feedback/actions";

const KINDS = [
  { value: "problema", label: "Algo no funciona" },
  { value: "idea", label: "Tengo una idea" },
  { value: "otro", label: "Otro" },
];

export default function FeedbackForm() {
  const [state, action, pending] = useActionState<FeedbackState, FormData>(sendFeedbackAction, {});
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="mt-6 space-y-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-5">
      <fieldset>
        <legend className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">¿De qué se trata?</legend>
        <div className="flex flex-wrap gap-2">
          {KINDS.map((k, i) => (
            <label key={k.value} className="cursor-pointer">
              <input type="radio" name="kind" value={k.value} defaultChecked={i === 0} className="peer sr-only" />
              <span className="inline-block rounded-xl border border-slate-300 dark:border-slate-600 px-3 py-1.5 text-sm text-slate-700 dark:text-slate-200 peer-checked:border-blue-600 peer-checked:bg-blue-50 dark:peer-checked:bg-blue-500/15 peer-checked:text-blue-700 dark:peer-checked:text-blue-300 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500">
                {k.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="message" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
          Tu mensaje
        </label>
        <textarea
          id="message"
          name="message"
          required
          minLength={5}
          maxLength={2000}
          rows={6}
          placeholder="Ej.: al importar el archivo de mi banco, las fechas salen cambiadas."
          className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>
      {state.error && <p className="text-sm text-red-600 dark:text-red-400" role="alert">{state.error}</p>}
      {state.ok && (
        <p className="text-sm text-emerald-700 dark:text-emerald-400" role="status">
          ¡Gracias! Recibimos tu comentario.
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="py-2.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-60"
      >
        {pending ? "Enviando..." : "Enviar"}
      </button>
    </form>
  );
}
