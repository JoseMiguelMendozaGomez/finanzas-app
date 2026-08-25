import { z } from "zod";
import { RECURRENCE_FREQUENCIES } from "@/lib/utils/recurrence";

const FREQUENCIES = RECURRENCE_FREQUENCIES;

export const createReminderSchema = z
  .object({
    title: z.string().trim().min(2, "El título es muy corto").max(80),
    description: z.string().trim().max(300).optional().or(z.literal("")),
    dueDate: z.string().min(1, "Selecciona una fecha"),
    isRecurring: z.coerce.boolean().default(false),
    recurrenceFrequency: z.enum(FREQUENCIES).optional(),
  })
  .refine((data) => !data.isRecurring || data.recurrenceFrequency, {
    message: "Selecciona la frecuencia de recurrencia",
    path: ["recurrenceFrequency"],
  });

export const updateReminderSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().trim().min(2, "El título es muy corto").max(80),
    description: z.string().trim().max(300).optional().or(z.literal("")),
    dueDate: z.string().min(1, "Selecciona una fecha"),
    isRecurring: z.coerce.boolean().default(false),
    recurrenceFrequency: z.enum(FREQUENCIES).optional(),
  })
  .refine((data) => !data.isRecurring || data.recurrenceFrequency, {
    message: "Selecciona la frecuencia de recurrencia",
    path: ["recurrenceFrequency"],
  });
