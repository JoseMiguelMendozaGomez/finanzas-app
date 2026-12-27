import type { Metadata } from "next";
import AuthLayout from "@/components/auth/AuthLayout";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";
import { turnstileSiteKey } from "@/lib/security/turnstile";

// La clave de Turnstile vive en las vars del Worker: se lee en cada visita, no al compilar.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Recuperar contraseña — Inverza",
  description: "Te enviamos un enlace para restablecer tu contraseña.",
};

export default function ForgotPasswordPage() {
  return (
    <AuthLayout
      title="¿Olvidaste tu contraseña?"
      subtitle="Ingresa tu correo y te enviamos un enlace para restablecerla"
    >
      <ForgotPasswordForm turnstileSiteKey={turnstileSiteKey()} />
    </AuthLayout>
  );
}
