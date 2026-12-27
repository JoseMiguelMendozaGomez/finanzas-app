import { z } from "zod";
import { dateOnly } from "@/lib/validation";

const money = (msg = "Ingresa un monto válido") =>
  z.preprocess(
    (val) => (typeof val === "string" ? val.trim().replace(",", ".") : val),
    z.coerce.number({ message: msg }).max(9_999_999_999, "Monto demasiado grande")
  );

/** Vacío = sin valor. */
const optionalMoney = z.preprocess(
  (val) => (typeof val === "string" ? val.trim().replace(",", ".") : val),
  z.union([z.literal("").transform(() => null), z.coerce.number({ message: "Ingresa un monto válido" }).min(0, "No puede ser negativo")])
);

const optionalDay = z.preprocess(
  (val) => (val === "" || val == null ? null : val),
  z.coerce.number().int().min(1, "Entre 1 y 31").max(31, "Entre 1 y 31").nullable()
);

export const walletSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().trim().min(2, "Mínimo 2 caracteres").max(40, "Máximo 40 caracteres"),
    kind: z.enum(["CASH", "BANK", "SAVINGS", "CREDIT_CARD"]),
    /** Saldo actual al crear la cuenta; en tarjetas, lo que se debe hoy (positivo). */
    balance: money().default(0),
    creditLimit: optionalMoney,
    statementDay: optionalDay,
    paymentDay: optionalDay,
  })
  .refine((d) => d.kind !== "CREDIT_CARD" || d.balance >= 0, {
    message: "Escribe lo que debes hoy (0 si no debes nada)",
    path: ["balance"],
  });

export const transferSchema = z
  .object({
    fromWalletId: z.string().min(1, "Elige la cuenta de origen"),
    toWalletId: z.string().min(1, "Elige la cuenta de destino"),
    amount: money().refine((v) => v > 0, "El monto debe ser mayor a 0"),
    date: dateOnly(),
    note: z.string().trim().max(120).optional().or(z.literal("")),
  })
  .refine((d) => d.fromWalletId !== d.toWalletId, {
    message: "Elige dos cuentas distintas",
    path: ["toWalletId"],
  });
