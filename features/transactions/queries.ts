import { prisma } from "@/lib/prisma/client";
import { getDefaultCategories } from "./default-categories";
import { isHiddenRecurrenceTemplate, getAllTimeTotal } from "./recurrence";

type TxType = "INCOME" | "EXPENSE";

export async function getCategories(userId: string, type: TxType) {
  const categories = await prisma.category.findMany({
    where: { userId, type },
    orderBy: { name: "asc" },
  });

  const existingNames = new Set(categories.map((c) => c.name));
  const suggestions = getDefaultCategories(type).filter(
    (c) => !existingNames.has(c.name)
  );

  return { categories, suggestions };
}

export async function getTransactionsByType(userId: string, type: TxType) {
  const transactions = await prisma.transaction.findMany({
    where: { userId, type },
    include: {
      category: true,
      reminders: { select: { notifyOffset: true } },
      receipt: { select: { updatedAt: true } },
    },
    orderBy: { date: "desc" },
  });

  // Decimal no es serializable de Server a Client Component — se convierte a number.
  return transactions
    .filter((t) => !isHiddenRecurrenceTemplate(t))
    .map((t) => ({
      ...t,
      amount: t.amount.toNumber(),
      notifyOffset: t.reminders[0]?.notifyOffset ?? null,
      // Versión de la foto, para que el navegador no muestre una vieja en caché.
      receiptVersion: t.receipt?.updatedAt.getTime() ?? null,
      receipt: undefined,
    }));
}

/**
 * Total acumulado hasta hoy — incluye las ocurrencias ya pasadas de
 * transacciones recurrentes, no solo su fila real (ver getAllTimeTotal).
 */
export async function getTransactionTotal(userId: string, type: TxType) {
  const transactions = await prisma.transaction.findMany({
    where: { userId, type },
    include: { category: true },
  });
  const withNumberAmount = transactions.map((t) => ({
    ...t,
    amount: t.amount.toNumber(),
  }));
  return getAllTimeTotal(withNumberAmount, type);
}

/** Todas las transacciones (ingresos + gastos) — para el calendario de Resumen. */
export async function getAllTransactions(userId: string) {
  const transactions = await prisma.transaction.findMany({
    where: { userId },
    include: { category: true },
    orderBy: { date: "desc" },
  });

  return transactions.map((t) => ({
    ...t,
    amount: t.amount.toNumber(),
  }));
}

/** Todas las categorías del usuario (ambos tipos) con conteo de uso — para /categorias. */
export async function getAllCategoriesWithCounts(userId: string) {
  return prisma.category.findMany({
    where: { userId },
    include: { _count: { select: { transactions: true } } },
    orderBy: [{ type: "asc" }, { name: "asc" }],
  });
}
