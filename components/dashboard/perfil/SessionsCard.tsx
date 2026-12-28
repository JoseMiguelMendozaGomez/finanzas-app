"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { signOutEverywhereAction } from "@/features/profile/actions";
import { forgetPushInBrowser } from "@/lib/push/client";

/** Seguridad de Perfil: cerrar la sesión en todos los dispositivos (también en este). */
export default function SessionsCard() {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">Sesiones abiertas</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          ¿Entraste desde un teléfono o computadora que ya no usas, o perdiste tu celular? Cierra la sesión en todos
          lados. Tendrás que volver a entrar con tu contraseña en cada dispositivo.
        </p>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">
          Cambiar tu contraseña también cierra todas las sesiones. Después de 5 intentos fallidos bloqueamos la cuenta 15
          minutos y te avisamos por correo. También te avisamos cuando alguien entra desde un navegador nuevo.{" "}
          <Link href="/seguridad" className="underline">Cómo protegemos tu cuenta</Link>.
        </p>
      </div>
      {confirming ? (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                await forgetPushInBrowser();
                await signOutEverywhereAction();
              })
            }
            className="py-2.5 px-5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            {pending ? "Cerrando sesiones..." : "Sí, cerrar en todos"}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => setConfirming(false)}
            className="py-2.5 px-5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancelar
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="py-2.5 px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Cerrar sesión en todos los dispositivos
        </button>
      )}
    </div>
  );
}
