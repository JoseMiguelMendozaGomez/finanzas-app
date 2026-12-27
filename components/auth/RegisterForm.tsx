"use client";

import Link from "next/link";
import { useActionState } from "react";
import FormField from "@/components/ui/FormField";
import { registerAction, type ActionState } from "@/features/auth/actions";
import { useFormFields } from "@/lib/hooks/useFormFields";
import Turnstile from "@/components/auth/Turnstile";

const initialState: ActionState = {};

export default function RegisterForm({ turnstileSiteKey }: { turnstileSiteKey?: string | null }) {
  const [state, formAction, isPending] = useActionState(
    registerAction,
    initialState
  );
  const [values, handleChange] = useFormFields({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  return (
    <>
      <form className="space-y-5" action={formAction}>
        <FormField
          id="name"
          label="Nombre completo"
          type="text"
          placeholder="Tu nombre"
          autoComplete="name"
          value={values.name}
          onChange={handleChange}
          error={state.errors?.name?.[0]}
        />

        <FormField
          id="email"
          label="Correo electrónico"
          type="email"
          placeholder="tu@correo.com"
          autoComplete="email"
          value={values.email}
          onChange={handleChange}
          error={state.errors?.email?.[0]}
        />

        <FormField
          id="password"
          label="Contraseña"
          type="password"
          placeholder="Mínimo 8 caracteres, con letra y número"
          autoComplete="new-password"
          value={values.password}
          onChange={handleChange}
          error={state.errors?.password?.[0]}
        />

        <FormField
          id="confirmPassword"
          label="Confirmar contraseña"
          type="password"
          placeholder="Repite tu contraseña"
          autoComplete="new-password"
          value={values.confirmPassword}
          onChange={handleChange}
          error={state.errors?.confirmPassword?.[0]}
        />

        <div>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              name="acceptTerms"
              className="mt-0.5 w-4 h-4 shrink-0 rounded border-slate-300 dark:border-slate-600 text-blue-600 dark:text-blue-400 focus:ring-blue-500"
            />
            <span className="text-sm text-slate-600 dark:text-slate-400 leading-snug">
              Tengo 18 años o más y acepto los{" "}
              <Link href="/terminos" target="_blank" className="text-blue-600 dark:text-blue-400 underline">
                Términos y condiciones
              </Link>{" "}
              y la{" "}
              <Link href="/privacidad" target="_blank" className="text-blue-600 dark:text-blue-400 underline">
                Política de privacidad
              </Link>
              . Entiendo que Inverza no da asesoría financiera.
            </span>
          </label>
          {state.errors?.acceptTerms?.[0] && (
            <p className="mt-1 text-sm text-red-600 dark:text-red-400" role="alert">
              {state.errors.acceptTerms[0]}
            </p>
          )}
        </div>

        {turnstileSiteKey && <Turnstile siteKey={turnstileSiteKey} resetSignal={state} />}

        {state.message && (
          <p className="text-sm text-red-600 dark:text-red-400" role="alert">
            {state.message}
          </p>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="w-full py-3 px-6 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold rounded-xl transition-all duration-200 shadow-sm hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 cursor-pointer mt-2 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isPending ? "Creando cuenta..." : "Crear cuenta"}
        </button>
      </form>

      {/* Footer del card */}
      <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-700 text-center">
        <p className="text-slate-400 dark:text-slate-500 text-sm">
          ¿Ya tienes una cuenta?{" "}
          <Link
            href="/login"
            className="text-blue-600 dark:text-blue-400 hover:text-blue-700 font-medium transition-colors duration-200"
          >
            Ya tengo una cuenta
          </Link>
        </p>
      </div>
    </>
  );
}
