"use client";

import { useEffect } from "react";
import { logoutAction } from "@/features/auth/actions";
import { forgetPushInBrowser } from "@/lib/push/client";

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutos sin actividad
const CHECK_EVERY_MS = 60 * 1000;
const ACTIVITY_EVENTS = ["pointerdown", "keydown", "scroll", "touchstart"] as const;

/**
 * Cierra la sesión tras 30 minutos sin interacción. Guarda la hora de la última actividad en
 * vez de reiniciar un temporizador en cada movimiento del mouse (más liviano), y revisa al
 * volver a la pestaña: los navegadores congelan los temporizadores de las pestañas ocultas.
 */
export default function IdleLogoutWatcher() {
  useEffect(() => {
    let last = Date.now();
    let loggingOut = false;
    const markActive = () => {
      last = Date.now();
    };
    const check = () => {
      if (!loggingOut && Date.now() - last >= IDLE_TIMEOUT_MS) {
        loggingOut = true;
        forgetPushInBrowser().finally(() => logoutAction());
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };

    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, markActive, { passive: true }));
    document.addEventListener("visibilitychange", onVisible);
    const id = setInterval(check, CHECK_EVERY_MS);
    return () => {
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, markActive));
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(id);
    };
  }, []);

  return null;
}
