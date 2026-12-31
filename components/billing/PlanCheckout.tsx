"use client";

import { useState } from "react";
import PaddleCheckoutButton from "./PaddleCheckoutButton";
import {
  ANNUAL_PER_MONTH_LABEL,
  ANNUAL_PRICE_LABEL,
  ANNUAL_SAVINGS_PERCENT,
  PLAN_PRICE_LABEL,
  TRIAL_DAYS,
  type PlanId,
} from "@/lib/billing/plan";

/** Elegir plan (anual o mensual), pagar y el aviso de cuánto y cuándo se cobra. */
export default function PlanCheckout({
  token,
  monthlyPriceId,
  annualPriceId,
  env,
  email,
  userId,
  mode,
  trialEnd,
}: {
  token: string;
  monthlyPriceId: string;
  /** null = el anual no está configurado: solo se ofrece el mensual. */
  annualPriceId: string | null;
  env: "sandbox" | "production";
  email: string;
  userId: string;
  /**
   * trial: prueba con tarjeta (modelo anterior). returning: reactiva después de cancelar.
   * subscribe: ya usó (o está usando) la prueba gratis sin tarjeta; se cobra hoy.
   */
  mode: "trial" | "returning" | "subscribe";
  trialEnd: string;
}) {
  const returning = mode !== "trial";
  // Empieza en mensual: el cobro grande se elige a propósito, no por no fijarse.
  const [plan, setPlan] = useState<PlanId>("monthly");
  const annual = plan === "annual" && annualPriceId !== null;
  const price = annual ? ANNUAL_PRICE_LABEL : PLAN_PRICE_LABEL;
  const every = annual ? "cada año" : "cada mes";

  const options = [
    ...(annualPriceId
      ? [{ id: "annual" as const, name: "Anual", price: ANNUAL_PRICE_LABEL, unit: "USD/año", note: `Equivale a ${ANNUAL_PER_MONTH_LABEL} al mes`, badge: `Mejor precio · ahorras ${ANNUAL_SAVINGS_PERCENT}%` }]
      : []),
    { id: "monthly" as const, name: "Mensual", price: PLAN_PRICE_LABEL, unit: "USD/mes", note: "Pagas mes a mes", badge: null },
  ];

  return (
    <div>
      <fieldset className="space-y-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-xl p-5">
        <legend className="float-left mb-3 w-full font-bold text-slate-900 dark:text-slate-50">
          {annualPriceId ? "Elige tu plan" : "Tu plan"}
        </legend>
        {options.map((o) => {
          const active = o.id === (annual ? "annual" : "monthly");
          return (
            <label
              key={o.id}
              data-plan={o.id}
              className={`clear-both flex items-center gap-3 rounded-2xl border-2 bg-white dark:bg-slate-900 p-4 cursor-pointer focus-within:ring-2 focus-within:ring-blue-500 ${
                active ? "border-blue-600 dark:border-blue-400" : "border-slate-200 dark:border-slate-700"
              }`}
            >
              <input type="radio" name="plan" value={o.id} checked={active} onChange={() => setPlan(o.id)} className="size-4 flex-none accent-blue-600" />
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-slate-900 dark:text-slate-50">{o.name}</span>
                <span className="block text-xs text-slate-600 dark:text-slate-400">{o.note}</span>
                {o.badge && <span className="mt-1 block text-xs font-semibold text-emerald-700 dark:text-emerald-300">{o.badge}</span>}
              </span>
              <span className="text-right">
                <span className="block text-xl font-extrabold text-blue-700 dark:text-blue-300">{o.price}</span>
                <span className="block text-xs text-slate-600 dark:text-slate-400">{o.unit}</span>
              </span>
            </label>
          );
        })}
      </fieldset>

      <div className="mt-4">
        <PaddleCheckoutButton
          token={token}
          priceId={annual ? annualPriceId : monthlyPriceId}
          env={env}
          email={email}
          userId={userId}
          label={
            mode === "trial"
              ? `Empezar ${TRIAL_DAYS} días gratis`
              : `${mode === "returning" ? "Reactivar" : "Suscribirme"} por ${price}/${annual ? "año" : "mes"}`
          }
        />
      </div>
      {/* Aviso que exigen Paddle y las marcas de tarjeta: claro y antes de pagar. */}
      <p data-disclosure aria-live="polite" className="mt-3 text-xs text-center text-slate-600 dark:text-slate-400 leading-relaxed">
        {returning
          ? `Se cobran ${price} USD hoy y luego ${every}, hasta que canceles.`
          : `Hoy no pagas nada. El ${trialEnd} se cobran ${price} USD y luego ${every}, hasta que canceles.`}{" "}
        {annual && (returning ? "Te avisamos por correo antes de cada renovación. " : "Te avisamos por correo antes de cobrar. ")}
        Cancela cuando quieras desde Perfil. Pago seguro procesado por Paddle.
      </p>
    </div>
  );
}
