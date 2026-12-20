import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import AuthLayout from "@/components/auth/AuthLayout";
import LoginForm from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Iniciar sesión — Inverza",
  description: "Accede a tu cuenta de Inverza.",
};

export default async function LoginPage() {
  // Con sesión iniciada no tiene sentido ver esta página (antes lo hacía proxy.ts).
  if ((await auth())?.user) redirect("/dashboard");

  return (
    <AuthLayout
      title="Bienvenido de vuelta"
      subtitle="Ingresa tus datos para acceder a tu cuenta"
    >
      <LoginForm />
    </AuthLayout>
  );
}
