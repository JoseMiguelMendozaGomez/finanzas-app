"use server";

import { writeBlockedMessage } from "@/lib/billing/access";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { setBudgetSchema, setMonthlyBudgetSchema } from "./schemas";

export type BudgetActionState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
};

/** Crea, cambia o (con monto vacío o 0) quita el presupuesto mensual de una categoría de gasto. */
export async function setBudgetAction(
  _prev: BudgetActionState,
  formData: FormData
): Promise<BudgetActionState> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  const blocked = await writeBlockedMessage(userId);
  if (blocked) return { message: blocked };

  const parsed = setBudgetSchema.safeParse({
    categoryId: formData.get("categoryId"),
    amount: formData.get("amount") ?? "",
  });
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors };

  const { categoryId, amount } = parsed.data;
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId },
    select: { type: true },
  });
  if (!category) return { message: "No encontramos esa categoría." };
  if (category.type !== "EXPENSE") {
    return { message: "Solo las categorías de gasto llevan presupuesto." };
  }

  if (amount === 0) {
    await prisma.budget.deleteMany({ where: { categoryId, userId } });
  } else {
    await prisma.budget.upsert({
      where: { categoryId },
      update: { amount },
      create: { categoryId, userId, amount },
    });
  }

  revalidatePath("/categorias");
  revalidatePath("/dashboard");
  return { success: true };
}

/** Crea, cambia o (vacío o 0) quita el tope total de gasto del mes. */
export async function setMonthlyBudgetAction(
  _prev: BudgetActionState,
  formData: FormData
): Promise<BudgetActionState> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  const blocked = await writeBlockedMessage(userId);
  if (blocked) return { message: blocked };

  const parsed = setMonthlyBudgetSchema.safeParse({ amount: formData.get("amount") ?? "" });
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors };

  const { amount } = parsed.data;
  if (amount === 0) await prisma.monthlyBudget.deleteMany({ where: { userId } });
  else await prisma.monthlyBudget.upsert({ where: { userId }, update: { amount }, create: { userId, amount } });

  revalidatePath("/categorias");
  revalidatePath("/dashboard");
  return { success: true };
}
