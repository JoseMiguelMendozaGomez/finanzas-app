import { z } from "zod";

/** Monto mensual del presupuesto. Vacío o 0 = quitar el presupuesto. */
export const setBudgetSchema = z.object({
  categoryId: z.string().min(1),
  amount: z.preprocess(
    (val) => (typeof val === "string" ? val.trim().replace(",", ".") : val),
    z.union([
      z.literal("").transform(() => 0),
      z.coerce
        .number({ message: "Ingresa un monto válido" })
        .min(0, "El monto no puede ser negativo")
        .max(9_999_999_999, "Monto demasiado grande"),
    ])
  ),
});

/** Tope total del mes. Vacío o 0 = quitarlo. */
export const setMonthlyBudgetSchema = setBudgetSchema.pick({ amount: true });
