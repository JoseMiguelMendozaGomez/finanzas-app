// El plan que se vende. Los textos de la portada, /precios y los términos salen de aquí
// para que el precio nunca quede distinto en dos lugares.
export const PLAN_NAME = "Inverza";
export const PLAN_PRICE_USD = 5.99;
export const PLAN_PRICE_LABEL = "$5.99";
/** Plan anual: lo mismo que el mensual, pagado una vez al año. */
export const ANNUAL_PRICE_USD = 47.99;
export const ANNUAL_PRICE_LABEL = "$47.99";
/** A cuánto sale por mes el anual y cuánto se ahorra frente a 12 meses del mensual. */
export const ANNUAL_PER_MONTH_LABEL = `$${(ANNUAL_PRICE_USD / 12).toFixed(2)}`;
export const ANNUAL_SAVINGS_PERCENT = Math.round((1 - ANNUAL_PRICE_USD / (PLAN_PRICE_USD * 12)) * 100);
export type PlanId = "monthly" | "annual";
/** Prueba con tarjeta de Paddle (modelo anterior). Solo la siguen viendo quienes ya la tenían. */
export const TRIAL_DAYS = 3;
/** Prueba gratis SIN tarjeta: al registrarse entran directo a la app con todo incluido. */
export const FREE_TRIAL_DAYS = 7;
/** Días para pedir el reembolso del primer cobro (política en /reembolsos). */
export const REFUND_DAYS = 14;

export const PLAN_FEATURES = [
  "Gastos, ingresos, cuentas y tarjetas sin límite",
  "Anotar rápido con favoritos, también sin internet",
  "Presupuestos, metas de ahorro y reportes",
  "Importar el estado de cuenta de tu banco (CSV)",
  "Recordatorios de pagos y aviso de la noche",
];
