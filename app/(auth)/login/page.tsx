import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { detectInAppBrowser } from "@/lib/in-app-browser";
import { auth, isGoogleEnabled } from "@/lib/auth/config";
import GoogleSignIn from "@/components/auth/GoogleSignIn";
import AuthLayout from "@/components/auth/AuthLayout";
import LoginForm from "@/components/auth/LoginForm";
import ClearPrivateCache from "@/components/pwa/ClearPrivateCache";

export const metadata: Metadata = {
  title: "Iniciar sesión — Inverza",
  description: "Accede a tu cuenta de Inverza.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; aviso?: string }>;
}) {
  const { error, aviso } = await searchParams;
  const notice =
    aviso === "clave"
      ? "Cambiaste tu contraseña. Cerramos la sesión en todos tus dispositivos: entra con la nueva."
      : aviso === "sesiones"
        ? "Cerramos la sesión en todos tus dispositivos. Vuelve a entrar con tu contraseña."
        : null;
  // Con sesión iniciada no tiene sentido ver esta página (antes lo hacía proxy.ts).
  if ((await auth())?.user) redirect("/dashboard");
  const inAppApp = detectInAppBrowser((await headers()).get("user-agent"));

  return (
    <AuthLayout
      title="Bienvenido de vuelta"
      subtitle="Ingresa tus datos para acceder a tu cuenta"
    >
      <ClearPrivateCache />
      {notice && (
        <p className="mb-5 rounded-xl border px-4 py-3 text-sm bg-emerald-50 border-emerald-100 text-emerald-800 dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:text-emerald-300" role="status">
          {notice}
        </p>
      )}
      {isGoogleEnabled() && <GoogleSignIn error={error} inAppApp={inAppApp} />}
      <LoginForm />
    </AuthLayout>
  );
}
