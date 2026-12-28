// Regla pura de acceso según la suscripción (sin base de datos, con pruebas).

export type Access =
  | { kind: "free"; canWrite: true } // cobros apagados, fundador o admin
  | { kind: "none"; canWrite: false } // nunca empezó la prueba → pantalla de suscripción
  | { kind: "trial"; canWrite: true; trialEndsAt: Date | null; cancelAt: Date | null }
  | { kind: "active"; canWrite: true; renewsAt: Date | null; cancelAt: Date | null }
  | { kind: "past_due"; canWrite: true } // falló el cobro: Paddle reintenta, pedimos actualizar la tarjeta
  | { kind: "ended"; canWrite: false }; // canceló o se pausó → solo lectura

export type SubscriptionRow = {
  status: string;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  cancelAt: Date | null;
} | null;

export function accessFor(input: { enabled: boolean; exempt: boolean; sub: SubscriptionRow }): Access {
  const { enabled, exempt, sub } = input;
  if (!enabled || exempt) return { kind: "free", canWrite: true };
  if (!sub) return { kind: "none", canWrite: false };
  switch (sub.status) {
    case "trialing":
      return { kind: "trial", canWrite: true, trialEndsAt: sub.trialEndsAt, cancelAt: sub.cancelAt };
    case "active":
      return { kind: "active", canWrite: true, renewsAt: sub.currentPeriodEnd, cancelAt: sub.cancelAt };
    case "past_due":
      return { kind: "past_due", canWrite: true };
    default:
      return { kind: "ended", canWrite: false };
  }
}
