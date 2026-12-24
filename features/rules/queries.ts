import { prisma } from "@/lib/prisma/client";

/** Reglas del usuario con el nombre y tipo de su categoría. */
export async function getRules(userId: string) {
  const rules = await prisma.categoryRule.findMany({
    where: { userId },
    include: { category: { select: { name: true, type: true, icon: true } } },
    orderBy: { keyword: "asc" },
  });
  return rules.map((r) => ({
    id: r.id,
    keyword: r.keyword,
    categoryId: r.categoryId,
    categoryName: r.category.name,
    categoryType: r.category.type,
    categoryIcon: r.category.icon,
  }));
}

export type RuleItem = Awaited<ReturnType<typeof getRules>>[number];
