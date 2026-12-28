"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { PUSH_OWNER_KEY } from "@/lib/push/config";
import { currentSubscription, disablePush, enablePush, isIos, isPushSupported, isStandalone } from "@/lib/push/client";
import { updatePushPrefAction, type PushPrefKind } from "@/features/push/actions";

type Status = "loading" | "unsupported" | "ios-install" | "unavailable" | "denied" | "off" | "on";

interface Props {
  userId: string;
  /** Clave pública VAPID; null si el servidor todavía no tiene avisos configurados. */
  vapidKey: string | null;
  payments: boolean;
  budgets: boolean;
  evening: boolean;
}

async function detect(userId: string, vapidKey: string | null): Promise<Status> {
  // iPhone/iPad en Safari (sin instalar) no tiene push: hay que instalar primero.
  if (isIos() && !isStandalone()) return "ios-install";
  if (!isPushSupported()) return "unsupported";
  if (!vapidKey) return "unavailable";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission !== "granted") return "off";
  const sub = await currentSubscription();
  return sub && localStorage.getItem(PUSH_OWNER_KEY) === userId ? "on" : "off";
}

const card =
  "bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-4";
const muted = "text-sm text-slate-500 dark:text-slate-400";

/** Perfil → avisos en este dispositivo (notificaciones push). */
export default function NotificationsToggle({ userId, vapidKey, payments, budgets, evening }: Props) {
  const [status, setStatus] = useState<Status>("loading");
  const [prefs, setPrefs] = useState({ payments, budgets, evening });
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let alive = true;
    detect(userId, vapidKey)
      .then((s) => alive && setStatus(s))
      .catch(() => alive && setStatus("unsupported"));
    return () => {
      alive = false;
    };
  }, [userId, vapidKey]);

  function turnOn() {
    if (!vapidKey) return;
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await enablePush(vapidKey, userId);
        if (result === "ok") {
          setStatus("on");
          setMessage({ ok: true, text: "Listo, los avisos quedaron activados en este dispositivo." });
        } else if (result === "denied") {
          setStatus("denied");
        } else {
          setMessage({ ok: false, text: "No pudimos activar los avisos. Intenta de nuevo en un momento." });
        }
      } catch {
        setMessage({ ok: false, text: "No pudimos activar los avisos. Intenta de nuevo en un momento." });
      }
    });
  }

  function turnOff() {
    setMessage(null);
    startTransition(async () => {
      await disablePush();
      setStatus("off");
      setMessage({ ok: true, text: "Apagaste los avisos en este dispositivo." });
    });
  }

  function setPref(kind: PushPrefKind, value: boolean) {
    const previous = prefs;
    setPrefs({ ...prefs, [kind]: value });
    startTransition(async () => {
      const { ok } = await updatePushPrefAction(kind, value).catch(() => ({ ok: false }));
      if (!ok) {
        setPrefs(previous);
        setMessage({ ok: false, text: "No se guardó el cambio. Intenta de nuevo." });
      }
    });
  }

  function sendTest() {
    setMessage(null);
    startTransition(async () => {
      const res = await fetch("/api/push/test", { method: "POST", credentials: "same-origin" }).catch(() => null);
      if (res?.ok) setMessage({ ok: true, text: "Te enviamos un aviso de prueba. Debería llegar en unos segundos." });
      else if (res?.status === 429) setMessage({ ok: false, text: "Espera unos segundos antes de enviar otra prueba." });
      else setMessage({ ok: false, text: "No pudimos enviar la prueba. Intenta de nuevo en un momento." });
    });
  }

  return (
    <div className={card} data-push-status={status}>
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">Avisos en este dispositivo</h2>
        <p className={`${muted} mt-1`}>
          Te avisamos cuando se acerca un pago o cuando vas llegando al límite de un presupuesto. Los avisos no
          muestran montos en la pantalla bloqueada.
        </p>
      </div>

      {status === "loading" && <p className={muted}>Revisando este dispositivo…</p>}

      {status === "unsupported" && (
        <p className={muted}>
          Este navegador no permite avisos. Prueba con Chrome, Edge, Firefox o Safari actualizados, o instala Inverza
          como app.
        </p>
      )}

      {status === "ios-install" && (
        <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-4 text-sm text-slate-700 dark:text-slate-200">
          Para recibir avisos, instala Inverza en tu pantalla de inicio y ábrela desde ahí.{" "}
          <Link href="/instalar" className="font-semibold text-blue-600 dark:text-blue-400 underline">
            Cómo instalarla
          </Link>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Necesitas iOS 16.4 o más reciente.</p>
        </div>
      )}

      {status === "unavailable" && <p className={muted}>Los avisos todavía no están disponibles. Muy pronto.</p>}

      {status === "denied" && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 p-4 text-sm text-amber-900 dark:text-amber-100 space-y-1">
          <p className="font-semibold">Los avisos están bloqueados para Inverza.</p>
          <p>Para reactivarlos:</p>
          <ul className="list-disc pl-5 space-y-0.5">
            <li>
              <strong>Android:</strong> mantén presionado el ícono de Inverza (o toca el candado junto a la dirección en
              Chrome) → Notificaciones → Permitir.
            </li>
            <li>
              <strong>iPhone:</strong> Ajustes → Notificaciones → Inverza → Permitir notificaciones.
            </li>
            <li>
              <strong>Computadora:</strong> toca el candado junto a la dirección → Notificaciones → Permitir.
            </li>
          </ul>
          <p>Después recarga esta página.</p>
        </div>
      )}

      {status === "off" && (
        <button
          type="button"
          disabled={pending}
          onClick={turnOn}
          className="py-2.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
        >
          {pending ? "Activando…" : "Activar avisos"}
        </button>
      )}

      {status === "on" && (
        <div className="space-y-4">
          <Switch label="Avisos en este dispositivo" checked onChange={turnOff} disabled={pending} />
          <div className="space-y-3 pl-1 border-l-2 border-slate-100 dark:border-slate-700 ml-1">
            <div className="pl-3">
              <Switch
                label="Pagos"
                hint="Recordatorios de pago y fechas de pago de tus tarjetas."
                checked={prefs.payments}
                onChange={(v) => setPref("payments", v)}
                disabled={pending}
              />
            </div>
            <div className="pl-3">
              <Switch
                label="Presupuestos"
                hint="Cuando llegas al 80% y al 100% de un presupuesto del mes."
                checked={prefs.budgets}
                onChange={(v) => setPref("budgets", v)}
                disabled={pending}
              />
            </div>
            <div className="pl-3">
              <Switch
                label="Recordatorio de la noche"
                hint="A las 8 p. m., solo si ese día no anotaste ningún gasto."
                checked={prefs.evening}
                onChange={(v) => setPref("evening", v)}
                disabled={pending}
              />
            </div>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={sendTest}
            className="py-2.5 px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
          >
            Enviar notificación de prueba
          </button>
        </div>
      )}

      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`text-sm ${message.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}

function Switch({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex items-start justify-between gap-4 cursor-pointer">
      <span className="min-w-0">
        <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">{label}</span>
        {hint && <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">{hint}</span>}
      </span>
      <span className="relative inline-flex shrink-0 mt-0.5">
        <input
          type="checkbox"
          role="switch"
          className="peer sr-only"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="w-11 h-6 rounded-full bg-slate-300 dark:bg-slate-600 peer-checked:bg-blue-600 peer-disabled:opacity-60 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-blue-400" />
        <span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}
