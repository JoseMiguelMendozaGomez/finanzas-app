import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { detectInAppBrowser } from "@/lib/in-app-browser";
import { auth, isGoogleEnabled } from "@/lib/auth/config";
import GoogleSignIn from "@/components/auth/GoogleSignIn";
import AuthLayout from "@/components/auth/AuthLayout";
import RegisterForm from "@/components/auth/RegisterForm";
import { turnstileSiteKey } from "@/lib/security/turnstile";

export const metadata: Metadata = {
  title: "Crear cuenta — Inverza",
  description:
    "Crea tu cuenta en Inverza y pruébala 7 días gratis, sin tarjeta.",
};

export default async function RegistroPage() {
  // Con sesión iniciada no tiene sentido ver esta página (antes lo hacía proxy.ts).
  if ((await auth())?.user) redirect("/dashboard");
  const inAppApp = detectInAppBrowser((await headers()).get("user-agent"));

  return (
    <AuthLayout
      title="Crea tu cuenta"
      subtitle="Empieza a controlar tus finanzas en minutos"
    >
      {isGoogleEnabled() && <GoogleSignIn inAppApp={inAppApp} />}
      <RegisterForm turnstileSiteKey={turnstileSiteKey()} />
    </AuthLayout>
  );
}
