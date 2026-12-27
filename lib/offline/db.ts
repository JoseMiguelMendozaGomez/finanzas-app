import { openDB, type IDBPDatabase } from "idb";
import { notifyQueueChanged } from "./events";

const DB_NAME = "inverza-offline";
const DB_VERSION = 1;
const STORE = "pending-transactions";

export interface QueuedTransaction {
  localId: string;
  type: "INCOME" | "EXPENSE";
  amount: string;
  date: string;
  description: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string | null;
  walletId?: string;
  notes?: string;
  isRecurring: boolean;
  recurrenceFrequency?: string;
  createdAt: number;
  /** Motivo por el que el servidor lo rechazó. Ya no se reintenta: la persona decide. */
  error?: string;
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "localId" });
        }
      },
    });
  }
  return dbPromise;
}

/**
 * Guarda una transacción creada sin conexión — solo se admiten categorías
 * ya existentes (crear una categoría nueva necesita ida y vuelta al
 * servidor, así que esa opción se deshabilita en el formulario si no hay
 * señal).
 */
export async function queueTransaction(
  item: Omit<QueuedTransaction, "localId" | "createdAt">
): Promise<QueuedTransaction> {
  const db = await getDb();
  const record: QueuedTransaction = {
    ...item,
    localId: crypto.randomUUID(),
    createdAt: Date.now(),
  };
  await db.add(STORE, record);
  notifyQueueChanged();
  return record;
}

export async function getQueuedTransactions(): Promise<QueuedTransaction[]> {
  const db = await getDb();
  const all = await db.getAll(STORE);
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function removeQueuedTransaction(localId: string): Promise<void> {
  const db = await getDb();
  await db.delete(STORE, localId);
  notifyQueueChanged();
}

/** Deja el pendiente en la lista con el motivo del rechazo, en vez de perderlo. */
export async function markQueuedFailed(localId: string, error: string): Promise<void> {
  const db = await getDb();
  const item = (await db.get(STORE, localId)) as QueuedTransaction | undefined;
  if (!item) return;
  await db.put(STORE, { ...item, error });
  notifyQueueChanged();
}

/** Vacía la cola de movimientos guardados sin conexión (p. ej. después de borrar todo). */
export async function clearQueuedTransactions(): Promise<void> {
  const db = await getDb();
  await db.clear(STORE);
  notifyQueueChanged();
}
