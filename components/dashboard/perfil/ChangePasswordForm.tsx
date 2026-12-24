"use client";

import { useActionState, useState } from "react";
import { Input } from "@/components/ui";
import {
  changePasswordAction,
  type ActionState,
} from "@/features/profile/actions";
import { useFormFields } from "@/lib/hooks/useFormFields";

const initialState: ActionState = {};

/** hasPassword=false: entró con Google y puede crear su primera contraseña (sin "actual"). */
export default function ChangePasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [state, formAction, isPending] = useActionState(
    changePasswordAction,
    initialState
  );
  // Limpia los campos después de un cambio exitoso — se fuerza un remount
  // del <form> cambiando su key, lo que también reinicia useFormFields.
  const [formKey, setFormKey] = useState(0);
  const [values, handleChange] = useFormFields({
    currentPassword: "",
    newPassword: "",
    confirmNewPassword: "",
  });

  const [handledState, setHandledState] = useState(state);
  if (state !== handledState) {
    setHandledState(state);
    if (state.success) setFormKey((k) => k + 1);
  }

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-4">
      <div>
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          {hasPassword ? "Cambiar contraseña" : "Crear una contraseña"}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {hasPassword
            ? "Necesitas tu contraseña actual para poner una nueva."
            : "Entraste con Google. Si creas una contraseña, también podrás entrar con tu correo."}
        </p>
      </div>
      <form key={formKey} action={formAction} className="space-y-4 max-w-sm">
        {hasPassword && (
          <Input
            id="currentPassword"
            name="currentPassword"
            label="Contraseña actual"
            type="password"
            autoComplete="current-password"
            value={values.currentPassword}
            onChange={handleChange}
            error={state.errors?.currentPassword?.[0]}
          />
        )}
        <Input
          id="newPassword"
          name="newPassword"
          label="Nueva contraseña"
          type="password"
          autoComplete="new-password"
          placeholder="Mínimo 8 caracteres, con letra y número"
          value={values.newPassword}
          onChange={handleChange}
          error={state.errors?.newPassword?.[0]}
        />
        <Input
          id="confirmNewPassword"
          name="confirmNewPassword"
          label="Confirmar nueva contraseña"
          type="password"
          autoComplete="new-password"
          value={values.confirmNewPassword}
          onChange={handleChange}
          error={state.errors?.confirmNewPassword?.[0]}
        />
        {state.message && (
          <p className="text-sm text-red-600 dark:text-red-400" role="alert">
            {state.message}
          </p>
        )}
        {state.success && (
          <p className="text-sm text-emerald-600 dark:text-emerald-400">
            {hasPassword ? "Contraseña actualizada." : "Contraseña creada."}
          </p>
        )}
        <button
          type="submit"
          disabled={isPending}
          className="py-2.5 px-6 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-60"
        >
          {isPending ? "Guardando..." : hasPassword ? "Cambiar contraseña" : "Crear contraseña"}
        </button>
      </form>
    </div>
  );
}
