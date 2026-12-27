"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getQueuedTransactions,
  markQueuedFailed,
  removeQueuedTransaction,
} from "@/lib/offline/db";
import { QUEUE_CHANGED_EVENT } from "@/lib/offline/events";
import { createTransactionAction } from "@/features/transactions/actions";

/**
 * Vive montado en todo el dashboard. Muestra un aviso cuando no hay
 * conexión y, apenas vuelve, sube las transacciones que se encolaron
 * offline (ver TransactionView.tsx) llamando a la misma Server Action que
 * se usa online.
 */
export default function OfflineSyncManager() {
  const router = useRouter();
  const [isOnline, setIsOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const syncingRef = useRef(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsOnline(navigator.onLine);

    async function refreshCount() {
      const items = await getQueuedTransactions();
      setPendingCount(items.filter((i) => !i.error).length);
    }

    async function syncQueue() {
      // Una sola pestaña sincroniza a la vez (el servidor igual ignora repetidos).
      if (navigator.locks) {
        await navigator.locks.request("inverza-sync", { ifAvailable: true }, async (lock) => {
          if (lock) await syncQueueNow();
        });
      } else {
        await syncQueueNow();
      }
    }

    async function syncQueueNow() {
      if (syncingRef.current) return;
      syncingRef.current = true;
      setSyncing(true);
      try {
        const items = (await getQueuedTransactions()).filter((i) => !i.error);
        let syncedAny = false;
        for (const item of items) {
          const fd = new FormData();
          fd.set("amount", item.amount);
          fd.set("date", item.date);
          fd.set("description", item.description);
          fd.set("categoryId", item.categoryId);
          if (item.walletId) fd.set("walletId", item.walletId);
          if (item.notes) fd.set("notes", item.notes);
          fd.set("isRecurring", item.isRecurring ? "on" : "off");
          fd.set("clientId", item.localId);
          if (item.recurrenceFrequency) {
            fd.set("recurrenceFrequency", item.recurrenceFrequency);
          }
          try {
            const result = await createTransactionAction(item.type, {}, fd);
            if (!result.errors && !result.message) {
              await removeQueuedTransaction(item.localId);
              syncedAny = true;
            } else {
              // El servidor rechazó este pendiente (ej. la categoría se borró
              // mientras tanto). Queda en la lista con el motivo para que la
              // persona lo vea y decida; no bloquea al resto de la cola.
              const reason =
                Object.values(result.errors ?? {}).flat()[0] ?? result.message ?? "El servidor no lo aceptó.";
              await markQueuedFailed(item.localId, reason);
            }
          } catch {
            // Sigue sin conexión de verdad — se reintenta en el próximo "online".
            break;
          }
        }
        if (syncedAny) router.refresh();
      } finally {
        syncingRef.current = false;
        setSyncing(false);
        refreshCount();
      }
    }

    function handleOnline() {
      setIsOnline(true);
      syncQueue();
    }
    function handleOffline() {
      setIsOnline(false);
    }

    refreshCount();
    window.addEventListener(QUEUE_CHANGED_EVENT, refreshCount);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    if (navigator.onLine) syncQueue();

    return () => {
      window.removeEventListener(QUEUE_CHANGED_EVENT, refreshCount);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [router]);

  if (isOnline && pendingCount === 0) return null;

  return (
    <div
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full shadow-lg text-sm font-medium flex items-center gap-2 ${
        !isOnline ? "bg-slate-800 text-white" : "bg-blue-600 text-white"
      }`}
      role="status"
    >
      <span
        className={`w-2 h-2 rounded-full shrink-0 ${
          !isOnline ? "bg-amber-400" : "bg-white dark:bg-slate-800 animate-pulse"
        }`}
      />
      {!isOnline
        ? pendingCount > 0
          ? `Sin conexión — ${pendingCount} pendiente${pendingCount === 1 ? "" : "s"} de sincronizar`
          : "Sin conexión"
        : syncing
          ? `Sincronizando ${pendingCount}...`
          : `${pendingCount} pendiente${pendingCount === 1 ? "" : "s"} de sincronizar`}
    </div>
  );
}
