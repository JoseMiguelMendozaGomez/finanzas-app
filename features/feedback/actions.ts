"use server";

import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";

export type FeedbackState = { ok?: boolean; error?: string };

const KINDS = ["problema", "idea", "otro"] as const;
const MAX_PER_DAY = 10;

/** Guarda un comentario o reporte del usuario; se lee en /admin. */
export async function sendFeedbackAction(_prev: FeedbackState, formData: FormData): Promise<FeedbackState> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { error: "Inicia sesión para enviar tu comentario." };

  const kind = String(formData.get("kind") ?? "");
  const message = String(formData.get("message") ?? "").trim();
  const page = String(formData.get("page") ?? "").slice(0, 200) || null;
  if (!KINDS.includes(kind as (typeof KINDS)[number])) return { error: "Elige el tipo de comentario." };
  if (message.length < 5) return { error: "Cuéntanos un poco más (al menos 5 caracteres)." };
  if (message.length > 2000) return { error: "El mensaje es muy largo (máximo 2000 caracteres)." };

  const today = await prisma.feedback.count({
    where: { userId, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
  });
  if (today >= MAX_PER_DAY) return { error: "Ya enviaste varios comentarios hoy. Intenta mañana." };

  await prisma.feedback.create({ data: { userId, kind, message, page } });
  return { ok: true };
}
