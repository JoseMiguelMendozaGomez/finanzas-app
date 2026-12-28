import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { CAPTURE_ENABLED } from "@/lib/capture/enabled";
import { auth } from "@/lib/auth/config";
import { getCaptureSettings } from "@/features/capture/queries";
import ConnectView from "@/components/dashboard/capture/ConnectView";

export const metadata: Metadata = {
  title: "Conectar — Inverza",
  description: "Registra tus gastos solos con Apple Pay o el correo de tu banco.",
};

export default async function ConnectPage() {
  if (!CAPTURE_ENABLED) notFound();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/login");

  const settings = await getCaptureSettings(userId);
  const host = (await headers()).get("host") ?? "inverza.dev";
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const baseUrl = `${local ? "http" : "https"}://${host}`;

  return <ConnectView settings={settings} baseUrl={baseUrl} />;
}
