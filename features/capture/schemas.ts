import { z } from "zod";
import { dateOnly } from "@/lib/validation";
import { MAX_MERCHANT } from "@/lib/capture/normalize-merchant";

const id = z.string().min(1).max(40);

/** Confirmar con un toque: la categoría elegida en la fila (o la sugerida). */
export const confirmSchema = z.object({
  id,
  categoryId: z.string().max(40).optional(),
  newCategoryName: z.string().trim().min(2).max(40).optional(),
});

/** Editar y confirmar: monto en unidades (4.50), comercio, categoría, fecha y cuenta. */
export const editConfirmSchema = z
  .object({
    id,
    amount: z.preprocess(
      (v) => (typeof v === "string" ? v.replace(",", ".") : v),
      z.coerce.number({ message: "Ingresa un monto válido" }).positive("El monto debe ser mayor a 0").max(100_000, "Máximo 100000")
    ),
    merchant: z.string().trim().min(1, "Escribe el comercio").max(MAX_MERCHANT),
    categoryId: z.string().max(40).optional(),
    newCategoryName: z.string().trim().min(2).max(40).optional(),
    date: dateOnly(),
    walletId: z.string().max(40).optional(),
  })
  .refine((d) => d.categoryId || d.newCategoryName, { message: "Selecciona una categoría", path: ["categoryId"] });

export const idsSchema = z.array(id).min(1).max(100);

/** Confirmar todos: cada uno con la categoría que tiene en pantalla. */
export const manySchema = z.array(confirmSchema).min(1).max(100);
