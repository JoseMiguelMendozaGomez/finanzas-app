import { z } from "zod";

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Mínimo 2 caracteres").max(60),
});

export const changePasswordSchema = z
  .object({
    // Opcional aquí: quien entró con Google no tiene contraseña actual (la acción
    // la exige solo si la cuenta ya tiene una).
    currentPassword: z.string().optional().default(""),
    newPassword: z
      .string()
      .min(8, "Mínimo 8 caracteres")
      .regex(/[a-zA-Z]/, "Debe incluir al menos una letra")
      .regex(/[0-9]/, "Debe incluir al menos un número"),
    confirmNewPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: "Las contraseñas no coinciden",
    path: ["confirmNewPassword"],
  });

/**
 * Confirmación de acciones peligrosas: la contraseña, o el correo si la cuenta
 * no tiene contraseña (entró con Google). La acción decide cuál exigir.
 */
const confirmIdentitySchema = z.object({
  password: z.string().optional().default(""),
  confirmEmail: z.string().trim().optional().default(""),
});

export const resetTransactionsSchema = confirmIdentitySchema;

export const deleteAccountSchema = confirmIdentitySchema;
