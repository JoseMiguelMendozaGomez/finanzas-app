import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth, isGoogleEnabled } from "@/lib/auth/config";
import GoogleSignIn from "@/components/auth/GoogleSignIn";
import AuthLayout from "@/components/auth/AuthLayout";
import RegisterForm from "@/components/auth/RegisterForm";
import { turnstileSiteKey } from "@/lib/security/turnstile";

export const metadata: Metadata = {
  title: "Crear cuenta — Inverza",
  description:
    "Crea tu cuenta gratuita en Inverza y empieza a controlar tus finanzas.",
};

export default async function RegistroPage() {
  // Con sesión iniciada no tiene sentido ver esta página (antes lo hacía proxy.ts).
  if ((await auth())?.user) redirect("/dashboard");

  return (
    <AuthLayout
      title="Crea tu cuenta gratis"
      subtitle="Empieza a controlar tus finanzas en minutos"
    >
      {isGoogleEnabled() && <GoogleSignIn />}
      <RegisterForm turnstileSiteKey={turnstileSiteKey()} />
    </AuthLayout>
  );
}
