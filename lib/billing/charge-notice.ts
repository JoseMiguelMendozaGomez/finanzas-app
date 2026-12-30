// Aviso por correo antes de cobrar el plan ANUAL (regla pura, con pruebas): son $47.99 de una
// vez y nadie debe llevarse la sorpresa. El mensual no lleva aviso.
import { ANNUAL_PRICE_LABEL } from "./plan";

const DAY = 86_400_000;
/** El cron corre una vez al día: con 2 días, el aviso sale entre 24 y 48 h antes del primer cobro. */
export const FIRST_CHARGE_NOTICE_DAYS = 2;
/** Renovaciones: sale entre 6 y 7 días antes. */
export const RENEWAL_NOTICE_DAYS = 7;

export type ChargeNotice = { kind: "charge-first" | "charge-renewal"; chargeAt: Date };

export function chargeNoticeFor(
  sub: { status: string; trialEndsAt: Date | null; currentPeriodEnd: Date | null; cancelAt: Date | null },
  now: Date,
): ChargeNotice | null {
  if (sub.cancelAt) return null;
  const within = (d: Date | null, days: number): d is Date =>
    !!d && d.getTime() > now.getTime() && d.getTime() - now.getTime() <= days * DAY;
  if (sub.status === "trialing" && within(sub.trialEndsAt, FIRST_CHARGE_NOTICE_DAYS)) {
    return { kind: "charge-first", chargeAt: sub.trialEndsAt };
  }
  if (sub.status === "active" && within(sub.currentPeriodEnd, RENEWAL_NOTICE_DAYS)) {
    return { kind: "charge-renewal", chargeAt: sub.currentPeriodEnd };
  }
  return null;
}

export function chargeNoticeEmail(notice: ChargeNotice, baseUrl: string) {
  const date = notice.chargeAt.toLocaleDateString("es-PA", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Panama",
  });
  const first = notice.kind === "charge-first";
  return {
    subject: first ? `Tu plan anual de Inverza empieza el ${date}` : `Tu plan anual de Inverza se renueva el ${date}`,
    html: `
      <p>Hola,</p>
      <p>${first ? "Tu prueba gratis está por terminar y empieza tu plan anual." : "Tu plan anual está por renovarse."}</p>
      <p>El <strong>${date}</strong> se cobrarán <strong>${ANNUAL_PRICE_LABEL} USD</strong> por un año completo de Inverza, más los impuestos de tu país si aplican.</p>
      <p>Si quieres seguir, no tienes que hacer nada. Para cambiar tu tarjeta o cancelar antes de esa fecha, entra a <a href="${baseUrl}/perfil/suscripcion">Perfil → Suscripción</a>.</p>
      <p>— Inverza</p>
    `,
  };
}
