"use client";

import Link from "next/link";
import { useActionState } from "react";
import FormField from "@/components/ui/FormField";
import { loginAction, type ActionState } from "@/features/auth/actions";
import { useFormFields } from "@/lib/hooks/useFormFields";

const initialState: ActionState = {};

export default function LoginForm() {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState
  );
  const [values, handleChange] = useFormFields({ email: "", password: "" });

  return (
    <>
      <form className="space-y-5" action={formAction}>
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
          placeholder="••••••••"
          autoComplete="current-password"
          value={values.password}
          onChange={handleChange}
          error={state.errors?.password?.[0]}
          labelSuffix={
            <Link
              href="/forgot-password"
              className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 transition-colors duration-200"
            >
              ¿Olvidaste tu contraseña?
            </Link>
          }
        />

        <label className="flex items-center gap-2.5 cursor-pointer w-fit">
          <input
            type="checkbox"
            name="rememberMe"
            className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-blue-600 dark:text-blue-400 focus:ring-blue-500"
          />
          <span className="text-sm text-slate-600 dark:text-slate-400">
            Recordarme en este dispositivo
          </span>
        </label>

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
          {isPending ? "Ingresando..." : "Iniciar sesión"}
        </button>
      </form>

      {/* Footer del card */}
      <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-700 text-center">
        <p className="text-slate-400 dark:text-slate-500 text-sm">
          ¿No tienes una cuenta?{" "}
          <Link
            href="/registro"
            className="text-blue-600 dark:text-blue-400 hover:text-blue-700 font-medium transition-colors duration-200"
          >
            Crear una cuenta
          </Link>
        </p>
      </div>
    </>
  );
}
