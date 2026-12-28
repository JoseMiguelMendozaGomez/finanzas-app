import { z } from "zod";
import { isAllowedPushEndpoint } from "./hosts";

const b64url = (max: number) => z.string().min(8).max(max).regex(/^[A-Za-z0-9_-]+=*$/, "Formato inválido");

/** Lo que entrega PushSubscription.toJSON() en el navegador. */
export const subscriptionSchema = z.object({
  endpoint: z
    .string()
    .max(1024)
    .refine(isAllowedPushEndpoint, "Servicio de avisos no reconocido"),
  keys: z.object({ p256dh: b64url(200), auth: b64url(64) }),
});

// Para apagar basta con que sea una dirección válida (se borra solo si es de la cuenta).
export const unsubscribeSchema = z.object({ endpoint: z.string().min(1).max(1024) });
