"use client";

import { PUSH_OWNER_KEY, PUSH_SYNC_KEY } from "./config";

export function isPushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** iPhone o iPad (los iPad nuevos se presentan como Mac con pantalla táctil). */
export function isIos() {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/** ¿Abierta como app instalada (pantalla de inicio)? */
export function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Clave pública VAPID (base64url) → bytes, como la pide pushManager.subscribe. */
export function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

async function post(path: string, body: unknown) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "same-origin",
  });
  return res.ok;
}

export async function sendSubscription(sub: PushSubscription, userId: string) {
  const ok = await post("/api/push/subscribe", sub.toJSON());
  if (ok) {
    localStorage.setItem(PUSH_OWNER_KEY, userId);
    localStorage.setItem(PUSH_SYNC_KEY, String(Date.now()));
  }
  return ok;
}

/** Activa los avisos en este navegador. Debe llamarse desde un toque (el permiso lo exige). */
export async function enablePush(vapidKey: string, userId: string): Promise<"ok" | "denied" | "error"> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "error";
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidKey) });
  }
  return (await sendSubscription(sub, userId)) ? "ok" : "error";
}

/** Apaga los avisos en este navegador (aquí y en el servidor). */
export async function disablePush(): Promise<boolean> {
  const sub = await currentSubscription();
  localStorage.removeItem(PUSH_OWNER_KEY);
  localStorage.removeItem(PUSH_SYNC_KEY);
  if (!sub) return true;
  const ok = await post("/api/push/unsubscribe", { endpoint: sub.endpoint }).catch(() => false);
  await sub.unsubscribe().catch(() => {});
  return ok;
}

/**
 * Al cerrar sesión: suelta la suscripción del navegador (el servidor la borra en logoutAction
 * con su cookie). Así otra cuenta en este dispositivo no hereda los avisos.
 */
export async function forgetPushInBrowser() {
  try {
    localStorage.removeItem(PUSH_OWNER_KEY);
    localStorage.removeItem(PUSH_SYNC_KEY);
    const sub = await currentSubscription();
    await sub?.unsubscribe();
  } catch {
    // sin soporte o sin permiso: no hay nada que soltar
  }
}
