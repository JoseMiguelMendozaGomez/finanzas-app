// Regla pura de acceso según la suscripción (sin base de datos, con pruebas).

export type Access =
  | { kind: "free"; canWrite: true } // cobros apagados, fundador o admin
  | { kind: "none"; canWrite: false } // sin prueba gratis configurada y sin suscripción → pantalla de suscripción
  | { kind: "free_trial"; canWrite: true; endsAt: Date } // prueba gratis sin tarjeta, aún vigente
  | { kind: "trial_over"; canWrite: false; endedAt: Date } // terminó la prueba gratis sin suscribirse → solo lectura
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

const DAY = 86_400_000;

/**
 * Fin de la prueba gratis sin tarjeta: `days` días desde que se registró, o desde `since`
 * (el día que se lanzó la prueba sin tarjeta) si se registró antes. Así quien se registró y se
 * fue en la pantalla de la tarjeta también recibe su semana completa.
 */
export function freeTrialEnd(createdAt: Date, days: number, since: Date | null): Date {
  const start = since && since.getTime() > createdAt.getTime() ? since : createdAt;
  return new Date(start.getTime() + days * DAY);
}

export function accessFor(input: {
  enabled: boolean;
  exempt: boolean;
  sub: SubscriptionRow;
  /** Fin de la prueba gratis sin tarjeta (null o ausente: no hay prueba gratis). */
  freeTrialEndsAt?: Date | null;
  now?: Date;
}): Access {
  const { enabled, exempt, sub, freeTrialEndsAt } = input;
  if (!enabled || exempt) return { kind: "free", canWrite: true };
  if (!sub) {
    if (!freeTrialEndsAt) return { kind: "none", canWrite: false };
    const now = input.now ?? new Date();
    return now.getTime() < freeTrialEndsAt.getTime()
      ? { kind: "free_trial", canWrite: true, endsAt: freeTrialEndsAt }
      : { kind: "trial_over", canWrite: false, endedAt: freeTrialEndsAt };
  }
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

/** Días completos que le quedan (redondeado hacia arriba): "te quedan 3 días". */
export function daysLeft(endsAt: Date, now: Date = new Date()): number {
  return Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / DAY));
}
