import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import { getAccess } from "@/lib/billing/access";
import { paddleClientConfig } from "@/lib/billing/config";
import { PLAN_FEATURES, PLAN_PRICE_LABEL, TRIAL_DAYS } from "@/lib/billing/plan";
import { logoutAction } from "@/features/auth/actions";
import { LogoLockup } from "@/components/brand/Logo";
import PaddleCheckoutButton from "@/components/billing/PaddleCheckoutButton";
import DeleteAccountCard from "@/components/dashboard/perfil/DeleteAccountCard";
import { getProfile } from "@/features/profile/queries";

export const metadata: Metadata = {
  title: "Tu suscripción — Inverza",
  robots: { index: false },
};

function trialEndLabel() {
  const d = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
  return d.toLocaleDateString("es-PA", { day: "numeric", month: "long", timeZone: "America/Panama" });
}

/** Pantalla para empezar la prueba (cuenta nueva) o reactivar (canceló antes). */
export default async function SuscripcionPage() {
  const session = await auth();
  const userId = session?.user?.id;
  const email = session?.user?.email;
  if (!userId || !email) redirect("/login");

  const [access, profile] = await Promise.all([getAccess(userId), getProfile(userId)]);
  if (access.kind !== "none" && access.kind !== "ended") redirect("/dashboard");

  const returning = access.kind === "ended";
  const paddle = paddleClientConfig(!returning);

  return (
    <main className="min-h-dvh bg-slate-50 dark:bg-slate-950 bg-gradient-to-b from-blue-950 via-blue-900 to-slate-50 dark:to-slate-950 bg-no-repeat [background-size:100%_max(100dvh,54rem)] px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="max-w-md mx-auto">
        <Link href="/" aria-label="Inverza — inicio" className="inline-flex">
          <LogoLockup variant="dark" className="h-10 w-auto" />
        </Link>

        <div className="mt-8 text-white">
          {!returning && (
            <span className="inline-block rounded-full bg-accent-400 text-blue-950 text-xs font-bold px-3 py-1 tracking-wide">
              {TRIAL_DAYS} DÍAS GRATIS
            </span>
          )}
          <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight">
            {returning ? "Qué bueno verte de vuelta" : "Que la quincena te alcance este mes"}
          </h1>
          <p className="mt-2 text-blue-200 text-sm leading-relaxed">
            {returning
              ? "Tus datos siguen aquí. Reactiva tu plan y sigue donde lo dejaste."
              : "Pruébalo todo gratis. Anota tus gastos y mira a dónde se va tu plata."}
          </p>
        </div>

        <section className="mt-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-xl p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-bold text-slate-900 dark:text-slate-50">Inverza completo</h2>
            <p>
              <span className="text-2xl font-extrabold text-blue-700 dark:text-blue-300">{PLAN_PRICE_LABEL}</span>
              <span className="text-xs text-slate-500"> USD/mes</span>
            </p>
          </div>
          <ul className="mt-3 space-y-2.5">
            {PLAN_FEATURES.map((f) => (
              <li key={f} className="flex gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                <span aria-hidden="true" className="mt-0.5 grid size-5 flex-none place-items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 text-[11px] font-black">
                  ✓
                </span>
                {f}
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-5">
          {paddle ? (
            <PaddleCheckoutButton
              token={paddle.token}
              priceId={paddle.priceId}
              env={paddle.env}
              email={email}
              userId={userId}
              label={returning ? `Reactivar por ${PLAN_PRICE_LABEL}/mes` : `Empezar ${TRIAL_DAYS} días gratis`}
            />
          ) : (
            <p className="text-sm text-center text-red-600 dark:text-red-400" role="alert">
              Los pagos no están disponibles en este momento. Intenta más tarde.
            </p>
          )}
          {/* Aviso que exigen Paddle y las marcas de tarjeta: claro y antes de pagar. */}
          <p data-disclosure className="mt-3 text-xs text-center text-slate-600 dark:text-slate-400 leading-relaxed">
            {returning
              ? `Se cobran ${PLAN_PRICE_LABEL} USD hoy y luego cada mes, hasta que canceles.`
              : `Hoy no pagas nada. El ${trialEndLabel()} se cobran ${PLAN_PRICE_LABEL} USD y luego cada mes, hasta que canceles.`}{" "}
            Cancela cuando quieras desde Perfil. Pago seguro procesado por Paddle.
          </p>
          <p className="mt-2 text-xs text-center text-slate-500">
            <Link href="/terminos#suscripcion" className="underline">Términos</Link> ·{" "}
            <Link href="/reembolsos" className="underline">Reembolsos</Link> ·{" "}
            <Link href="/privacidad" className="underline">Privacidad</Link>
          </p>
        </div>

        <form action={logoutAction} className="mt-8 text-center">
          <button type="submit" className="text-sm text-slate-500 dark:text-slate-400 underline">
            Cerrar sesión
          </button>
        </form>

        {/* Sin suscripción no se llega a Perfil: aquí también se puede borrar la cuenta (privacidad). */}
        <details data-delete-account className="mt-4 text-center">
          <summary className="cursor-pointer text-xs text-slate-400 dark:text-slate-500 underline">Eliminar mi cuenta</summary>
          <div className="mt-4 text-left">
            <DeleteAccountCard hasPassword={profile?.hasPassword ?? true} />
          </div>
        </details>
      </div>
    </main>
  );
}
