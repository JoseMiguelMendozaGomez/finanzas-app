import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth, isGoogleEnabled } from "@/lib/auth/config";
import GoogleSignIn from "@/components/auth/GoogleSignIn";
import AuthLayout from "@/components/auth/AuthLayout";
import LoginForm from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Iniciar sesión — Inverza",
  description: "Accede a tu cuenta de Inverza.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  // Con sesión iniciada no tiene sentido ver esta página (antes lo hacía proxy.ts).
  if ((await auth())?.user) redirect("/dashboard");

  return (
    <AuthLayout
      title="Bienvenido de vuelta"
      subtitle="Ingresa tus datos para acceder a tu cuenta"
    >
      {isGoogleEnabled() && <GoogleSignIn error={error} />}
      <LoginForm />
    </AuthLayout>
  );
}
