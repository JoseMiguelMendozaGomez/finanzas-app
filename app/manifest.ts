import type { MetadataRoute } from "next";
import { PALETTE } from "@/lib/theme/palette";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Inverza — Finanzas personales",
    short_name: "Inverza",
    description:
      "Controlá tus ingresos, gastos, metas de ahorro y recordatorios desde el celular.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: PALETTE.background,
    theme_color: PALETTE.primary,
    lang: "es",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
