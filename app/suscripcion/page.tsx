import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import { daysLeft, getAccess } from "@/lib/billing/access";
import { paddleClientConfig } from "@/lib/billing/config";
import { PLAN_FEATURES, TRIAL_DAYS } from "@/lib/billing/plan";
import { logoutAction } from "@/features/auth/actions";
import { LogoLockup } from "@/components/brand/Logo";
import PlanCheckout from "@/components/billing/PlanCheckout";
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
  if (access.kind !== "none" && access.kind !== "ended" && access.kind !== "free_trial" && access.kind !== "trial_over") {
    redirect("/dashboard");
  }

  // none: modelo anterior (prueba con tarjeta). ended: vuelve tras cancelar.
  // free_trial / trial_over: ya tuvo su semana gratis sin tarjeta → se cobra hoy, sin otra prueba.
  const mode = access.kind === "none" ? "trial" : access.kind === "ended" ? "returning" : "subscribe";
  const returning = mode !== "trial";
  const paddle = paddleClientConfig(!returning);
  const headline =
    access.kind === "ended"
      ? { title: "Qué bueno verte de vuelta", text: "Tus datos siguen aquí. Reactiva tu plan y sigue donde lo dejaste." }
      : access.kind === "trial_over"
        ? {
            title: "Tu semana gratis terminó",
            text: "Todo lo que anotaste sigue aquí. Elige tu plan y sigue sabiendo a dónde se va tu plata.",
          }
        : access.kind === "free_trial"
          ? {
              title: "Asegura tu plan",
              text: `Te ${daysLeft(access.endsAt) === 1 ? "queda 1 día" : `quedan ${daysLeft(access.endsAt)} días`} de prueba gratis. Si te suscribes hoy, sigues sin cortes.`,
            }
          : { title: "Que la quincena te alcance este mes", text: "Pruébalo todo gratis. Anota tus gastos y mira a dónde se va tu plata." };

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
          <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight">{headline.title}</h1>
          <p className="mt-2 text-blue-200 text-sm leading-relaxed">{headline.text}</p>
        </div>

        <section className="mt-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-xl p-5">
          <h2 className="font-bold text-slate-900 dark:text-slate-50">Inverza completo</h2>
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
            <PlanCheckout
              token={paddle.token}
              monthlyPriceId={paddle.priceId}
              annualPriceId={paddle.annualPriceId}
              env={paddle.env}
              email={email}
              userId={userId}
              mode={mode}
              trialEnd={trialEndLabel()}
            />
          ) : (
            <p className="text-sm text-center text-red-600 dark:text-red-400" role="alert">
              Los pagos no están disponibles en este momento. Intenta más tarde.
            </p>
          )}
          <p className="mt-2 text-xs text-center text-slate-500">
            <Link href="/terminos#suscripcion" className="underline">Términos</Link> ·{" "}
            <Link href="/reembolsos" className="underline">Reembolsos</Link> ·{" "}
            <Link href="/privacidad" className="underline">Privacidad</Link>
          </p>
        </div>

        {(access.kind === "free_trial" || access.kind === "trial_over" || access.kind === "ended") && (
          <p className="mt-6 text-center">
            <Link href="/dashboard" className="text-sm font-semibold text-blue-700 dark:text-blue-300 underline">
              {access.kind === "free_trial" ? "Seguir con mi prueba gratis" : "Ver mis datos"}
            </Link>
          </p>
        )}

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
