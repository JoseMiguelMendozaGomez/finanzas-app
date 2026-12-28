"use client";

import Link from "next/link";

import { useActionState, useState } from "react";
import { PageHeader, Input } from "@/components/ui";
import {
  updateProfileAction,
  type ActionState,
} from "@/features/profile/actions";
import AvatarUploader from "./AvatarUploader";
import ChangePasswordForm from "./ChangePasswordForm";
import SessionsCard from "./SessionsCard";
import DataExportCard from "./DataExportCard";
import NotificationsToggle from "./NotificationsToggle";
import ResetTransactionsCard from "./ResetTransactionsCard";
import DeleteAccountCard from "./DeleteAccountCard";
import { CAPTURE_ENABLED } from "@/lib/capture/enabled";

interface ProfileViewProps {
  userId: string;
  name: string | null;
  email: string;
  memberSince: Date;
  avatarUpdatedAt?: number;
  transactionCount: number;
  linkedReminderCount: number;
  /** false si entró con Google y no tiene contraseña. */
  hasPassword: boolean;
  /** Clave pública VAPID (null = avisos sin configurar en el servidor). */
  vapidKey: string | null;
  pushPayments: boolean;
  pushBudgets: boolean;
  pushEvening: boolean;
  /** Cobros activos: enlace a Perfil → Suscripción. */
  showSubscription?: boolean;
}

const initialState: ActionState = {};

export default function ProfileView({
  userId,
  name,
  email,
  memberSince,
  avatarUpdatedAt,
  transactionCount,
  linkedReminderCount,
  hasPassword,
  vapidKey,
  pushPayments,
  pushBudgets,
  pushEvening,
  showSubscription = false,
}: ProfileViewProps) {
  const [state, formAction, isPending] = useActionState(
    updateProfileAction,
    initialState
  );
  // Refleja el nombre recién guardado en el avatar de esta misma página sin
  // esperar a un refetch del servidor.
  const [savedName, setSavedName] = useState(name);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Perfil"
        description="Tu cuenta y cómo queres que te llamemos."
      />

      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-4 flex-wrap">
          <AvatarUploader
            userId={userId}
            name={savedName}
            email={email}
            avatarUpdatedAt={avatarUpdatedAt}
          />
          <div className="min-w-0">
            <p className="text-base font-semibold text-slate-900 dark:text-slate-50 truncate">
              {savedName || "Sin nombre"}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 truncate">{email}</p>
          </div>
        </div>

        <form
          action={(formData) => {
            const value = formData.get("name");
            if (typeof value === "string") setSavedName(value);
            formAction(formData);
          }}
          className="space-y-4 max-w-sm"
        >
          <Input
            id="name"
            name="name"
            label="Nombre para mostrar"
            defaultValue={name ?? ""}
            placeholder="Ej: José"
            hint="Así te vamos a saludar en tu dashboard."
            error={state.errors?.name?.[0]}
          />
          {state.message && (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
              {state.message}
            </p>
          )}
          {state.success && (
            <p className="text-sm text-emerald-600 dark:text-emerald-400">Guardado.</p>
          )}
          <button
            type="submit"
            disabled={isPending}
            className="py-2.5 px-6 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-60"
          >
            {isPending ? "Guardando..." : "Guardar cambios"}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
          <p className="text-xs text-slate-400 dark:text-slate-500">
            Miembro desde{" "}
            {memberSince.toLocaleDateString("es-PA", {
              day: "2-digit",
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            })}
          </p>
        </div>
      </div>

      {showSubscription && (
        <Link
          href="/perfil/suscripcion"
          data-link-suscripcion
          className="flex items-center gap-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8 hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold text-slate-900 dark:text-slate-50">Suscripción</span>
            <span className="block text-sm text-slate-500 dark:text-slate-400 mt-1">Tu plan, tu tarjeta y tus recibos.</span>
          </span>
          <span aria-hidden="true" className="text-slate-400 text-xl">›</span>
        </Link>
      )}

      <NotificationsToggle userId={userId} vapidKey={vapidKey} payments={pushPayments} budgets={pushBudgets} evening={pushEvening} />

      {CAPTURE_ENABLED && (
      <Link
        href="/conectar"
        data-link-conectar
        className="flex items-center gap-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8 hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold text-slate-900 dark:text-slate-50">Captura automática</span>
          <span className="block text-sm text-slate-500 dark:text-slate-400 mt-1">
            Conecta Apple Pay o el correo de tu banco y tus gastos llegan solos para confirmar.
          </span>
        </span>
        <span aria-hidden="true" className="text-slate-400 text-xl">›</span>
      </Link>
      )}

      <ChangePasswordForm hasPassword={hasPassword} />

      <SessionsCard />

      <DataExportCard />

      <ResetTransactionsCard
        transactionCount={transactionCount}
        linkedReminderCount={linkedReminderCount}
        hasPassword={hasPassword}
      />

      <DeleteAccountCard hasPassword={hasPassword} />
    </div>
  );
}
