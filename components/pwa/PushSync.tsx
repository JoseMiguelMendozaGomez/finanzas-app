"use client";

import { useEffect } from "react";
import { PUSH_OWNER_KEY, PUSH_SYNC_EVERY_MS, PUSH_SYNC_KEY } from "@/lib/push/config";
import { currentSubscription, sendSubscription } from "@/lib/push/client";

/**
 * Una vez al día confirma al servidor la suscripción push de este navegador (renueva
 * lastSeenAt y la zona horaria). Solo si la activó ESTA cuenta: nunca suscribe a otra
 * persona que entre en el mismo dispositivo.
 */
export default function PushSync({ userId }: { userId: string }) {
  useEffect(() => {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    if (localStorage.getItem(PUSH_OWNER_KEY) !== userId) return;
    const last = Number(localStorage.getItem(PUSH_SYNC_KEY) || 0);
    if (Date.now() - last < PUSH_SYNC_EVERY_MS) return;
    currentSubscription()
      .then((sub) => (sub ? sendSubscription(sub, userId) : null))
      .catch(() => {});
  }, [userId]);
  return null;
}
