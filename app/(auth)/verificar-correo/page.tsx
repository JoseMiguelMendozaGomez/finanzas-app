import type { Metadata } from "next";
import AuthLayout from "@/components/auth/AuthLayout";
import ConfirmEmailForm from "@/components/verify/ConfirmEmailForm";

export const metadata: Metadata = { title: "Confirmar correo — Inverza", robots: { index: false } };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthLayout title="Confirma tu correo" subtitle="Un paso más para proteger tu cuenta">
      {token ? (
        <ConfirmEmailForm token={token} />
      ) : (
        <p className="text-sm text-center text-slate-600 dark:text-slate-400">
          Este enlace no es válido. Entra a tu cuenta y pide uno nuevo desde el aviso de arriba.
        </p>
      )}
    </AuthLayout>
  );
}
