"use server";

import { writeBlockedMessage } from "@/lib/billing/access";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/lib/generated/prisma/client";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { normalizeText } from "./match";

export type RuleActionState = { errors?: Record<string, string[]>; message?: string; success?: boolean };

const ruleSchema = z.object({
  keyword: z.string().trim().min(2, "Mínimo 2 letras").max(40, "Máximo 40 caracteres"),
  categoryId: z.string().min(1, "Elige una categoría"),
});

export async function createRuleAction(_prev: RuleActionState, formData: FormData): Promise<RuleActionState> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { message: "Tu sesión expiró. Inicia sesión de nuevo." };
  const blocked = await writeBlockedMessage(userId);
  if (blocked) return { message: blocked };

  const parsed = ruleSchema.safeParse({ keyword: formData.get("keyword"), categoryId: formData.get("categoryId") });
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors };

  const category = await prisma.category.findFirst({ where: { id: parsed.data.categoryId, userId }, select: { id: true } });
  if (!category) return { errors: { categoryId: ["Elige una categoría"] } };

  try {
    await prisma.categoryRule.create({
      data: { userId, categoryId: category.id, keyword: normalizeText(parsed.data.keyword) },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { errors: { keyword: ["Ya tienes una regla con esa palabra"] } };
    }
    throw error;
  }
  revalidatePath("/categorias");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteRuleAction(ruleId: string) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return;
  await prisma.categoryRule.deleteMany({ where: { id: ruleId, userId } });
  revalidatePath("/categorias");
  revalidatePath("/dashboard");
}
