// Aviso por correo antes de que termine la prueba gratis sin tarjeta (regla pura, con pruebas).
// No hay cobro sorpresa (no hay tarjeta): el correo es para que no se le corte el anotar.
import { ANNUAL_PER_MONTH_LABEL, PLAN_PRICE_LABEL } from "./plan";

const DAY = 86_400_000;
/** El cron corre una vez al día: con 2 días, el aviso sale entre 24 y 48 h antes del final. */
export const TRIAL_ENDING_NOTICE_DAYS = 2;

/** true si la prueba termina dentro de los próximos TRIAL_ENDING_NOTICE_DAYS días. */
export function trialEndingSoon(endsAt: Date, now: Date): boolean {
  const ms = endsAt.getTime() - now.getTime();
  return ms > 0 && ms <= TRIAL_ENDING_NOTICE_DAYS * DAY;
}

export function trialEndingEmail(endsAt: Date, movements: number, baseUrl: string) {
  const date = endsAt.toLocaleDateString("es-PA", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Panama" });
  const progress =
    movements > 0
      ? `<p>En estos días anotaste <strong>${movements} ${movements === 1 ? "movimiento" : "movimientos"}</strong>. Ya empiezas a ver a dónde se va tu plata: no lo pierdas ahora.</p>`
      : `<p>Todavía no anotaste nada. Aprovecha lo que queda: anota lo que gastaste hoy y mira cómo se ve tu mes.</p>`;
  return {
    subject: `Tu prueba gratis de Inverza termina el ${date}`,
    html: `
      <p>Hola,</p>
      <p>Tu prueba gratis de Inverza termina el <strong>${date}</strong>.</p>
      ${progress}
      <p>Para seguir anotando, elige tu plan: <strong>${PLAN_PRICE_LABEL} USD al mes</strong>, o el año completo a <strong>${ANNUAL_PER_MONTH_LABEL} USD al mes</strong>.</p>
      <p><a href="${baseUrl}/suscripcion" style="display:inline-block;padding:12px 20px;border-radius:12px;background:#a04c90;color:#fff;font-weight:600;text-decoration:none">Elegir mi plan</a></p>
      <p>Si no eliges ninguno, no se cobra nada: tu cuenta pasa a modo lectura y tus datos se quedan guardados.</p>
      <p>— Inverza</p>
    `,
  };
}
