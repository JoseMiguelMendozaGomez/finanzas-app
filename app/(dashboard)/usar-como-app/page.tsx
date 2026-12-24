import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import InstallGuide from "@/components/install/InstallGuide";

export const metadata: Metadata = {
  title: "Usar como App — Inverza",
  description: "Cómo instalar Inverza en tu iPhone o Android.",
};

export default function UsarComoAppPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Usar como App"
        description="Instala Inverza en tu teléfono para abrirla desde un ícono, a pantalla completa y sin internet."
      />
      <InstallGuide />
    </div>
  );
}
