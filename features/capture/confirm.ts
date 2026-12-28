// Confirmar un gasto capturado: crea el movimiento real (mismo modelo y mismas reglas que
// anotar un gasto a mano) y deja la captura en CONFIRMED enlazada a él. Solo del dueño.
import { prisma } from "@/lib/prisma/client";
import { getUserTimeZone } from "@/lib/utils/user-time";
import { safeTimeZone, zonedNow } from "@/lib/utils/timezone";
import { DEFAULT_CATEGORY_ICON, DEFAULT_EXPENSE_CATEGORIES } from "@/features/transactions/default-categories";

export const FALLBACK_CATEGORY = "Otros";

export interface ConfirmOverrides {
  amount?: number;
  merchant?: string;
  categoryId?: string;
  newCategoryName?: string;
  /** AAAA-MM-DD */
  date?: string;
  walletId?: string;
}

export type ConfirmResult = { ok: true; transactionId: string } | { ok: false; message: string };

async function ownedExpenseCategory(userId: string, categoryId: string | null | undefined) {
  if (!categoryId) return null;
  const c = await prisma.category.findFirst({ where: { id: categoryId, userId, type: "EXPENSE" }, select: { id: true } });
  return c?.id ?? null;
}

/** Crea (o reutiliza) una categoría de gasto por nombre; solo las sugeridas por la app u "Otros". */
async function namedExpenseCategory(userId: string, name: string) {
  const preset = DEFAULT_EXPENSE_CATEGORIES.find((c) => c.name === name);
  if (!preset && name !== FALLBACK_CATEGORY) return null;
  const c = await prisma.category.upsert({
    where: { userId_name_type: { userId, name, type: "EXPENSE" } },
    update: {},
    create: { userId, name, type: "EXPENSE", icon: preset?.icon ?? DEFAULT_CATEGORY_ICON, color: preset?.color ?? null },
    select: { id: true },
  });
  return c.id;
}

/** Cuenta del usuario: la elegida, o una tarjeta/cuenta cuyo nombre termina con esos 4 dígitos. */
async function resolveWallet(userId: string, walletId: string | undefined, cardLast4: string | null) {
  if (walletId) {
    const w = await prisma.wallet.findFirst({ where: { id: walletId, userId }, select: { id: true } });
    return w?.id ?? null;
  }
  if (!cardLast4) return null;
  const matches = await prisma.wallet.findMany({
    where: { userId, archived: false, name: { contains: cardLast4 } },
    select: { id: true },
    take: 2,
  });
  return matches.length === 1 ? matches[0].id : null;
}

/** Día local (medianoche UTC, como los demás movimientos) de la hora de la compra. */
export function localDay(occurredAt: Date, timeZone: string): Date {
  const z = zonedNow(timeZone, occurredAt);
  return new Date(Date.UTC(z.getUTCFullYear(), z.getUTCMonth(), z.getUTCDate()));
}

export async function confirmPending(userId: string, id: string, o: ConfirmOverrides = {}): Promise<ConfirmResult> {
  const pending = await prisma.pendingExpense.findFirst({
    where: { id, userId, status: "PENDING" },
    select: { id: true, amountCents: true, merchant: true, cardLast4: true, occurredAt: true, suggestedCategoryId: true },
  });
  if (!pending) return { ok: false, message: "Este gasto ya no está por confirmar." };

  let categoryId = await ownedExpenseCategory(userId, o.categoryId);
  if (o.categoryId && !categoryId) return { ok: false, message: "Selecciona una categoría válida." };
  if (!categoryId && o.newCategoryName) {
    categoryId = await namedExpenseCategory(userId, o.newCategoryName);
    if (!categoryId) return { ok: false, message: "Selecciona una categoría válida." };
  }
  categoryId ??= (await ownedExpenseCategory(userId, pending.suggestedCategoryId)) ?? (await namedExpenseCategory(userId, FALLBACK_CATEGORY));
  if (!categoryId) return { ok: false, message: "Selecciona una categoría válida." };

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { timeZone: true } });
  const tz = user?.timeZone ? safeTimeZone(user.timeZone) : await getUserTimeZone();
  const date = o.date ? new Date(o.date) : localDay(pending.occurredAt, tz);
  const walletId = await resolveWallet(userId, o.walletId, pending.cardLast4);
  const amount = o.amount ?? pending.amountCents / 100;
  const description = (o.merchant ?? pending.merchant).slice(0, 200);

  return prisma.$transaction(async (db) => {
    // Pasa a CONFIRMED solo si seguía pendiente: dos toques (o dos pestañas) crean un solo gasto.
    const claimed = await db.pendingExpense.updateMany({
      where: { id: pending.id, userId, status: "PENDING" },
      data: { status: "CONFIRMED", resolvedAt: new Date() },
    });
    if (claimed.count !== 1) return { ok: false as const, message: "Este gasto ya no está por confirmar." };
    const tx = await db.transaction.create({
      data: { type: "EXPENSE", amount, date, description, userId, categoryId, walletId },
      select: { id: true },
    });
    await db.pendingExpense.update({ where: { id: pending.id }, data: { transactionId: tx.id } });
    return { ok: true as const, transactionId: tx.id };
  });
}
