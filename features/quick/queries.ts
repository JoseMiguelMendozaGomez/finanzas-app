import { prisma } from "@/lib/prisma/client";
import { getCategories } from "@/features/transactions/queries";
import { FAVORITE_DAYS, pickFavorites } from "./favorites";

const DAY = 86_400_000;

/** Lo que necesita la pantalla "Anotar rápido": favoritos y categorías de gasto. */
export async function getQuickAddData(userId: string) {
  const since = new Date(Date.now() - FAVORITE_DAYS * DAY);
  const [recent, { categories, suggestions }] = await Promise.all([
    prisma.transaction.findMany({
      // Los recurrentes se repiten solos: no hace falta tenerlos como favoritos.
      where: { userId, type: "EXPENSE", isRecurring: false, date: { gte: since } },
      select: {
        description: true,
        amount: true,
        walletId: true,
        date: true,
        category: { select: { id: true, name: true, icon: true } },
      },
      orderBy: { date: "desc" },
      take: 2000,
    }),
    getCategories(userId, "EXPENSE"),
  ]);

  const favorites = pickFavorites(
    recent.map((t) => ({
      description: t.description,
      categoryId: t.category.id,
      categoryName: t.category.name,
      categoryIcon: t.category.icon,
      amount: Number(t.amount),
      walletId: t.walletId,
      date: t.date,
    }))
  );

  return {
    favorites,
    categories: categories.map((c) => ({ id: c.id, name: c.name, icon: c.icon })),
    suggestions: suggestions.map((s) => ({ name: s.name, icon: s.icon })),
  };
}
