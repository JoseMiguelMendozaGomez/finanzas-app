import type { MetadataRoute } from "next";
import { PALETTE } from "@/lib/theme/palette";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Inverza — Finanzas personales",
    short_name: "Inverza",
    description:
      "Controla tus ingresos, gastos, metas de ahorro y recordatorios desde el celular.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: PALETTE.background,
    theme_color: PALETTE.primary,
    lang: "es",
    // Android: al mantener presionado el ícono (iPhone no muestra estos atajos).
    shortcuts: [
      {
        name: "Anotar gasto",
        short_name: "Anotar",
        description: "Anota un gasto en uno o dos toques",
        url: "/anotar",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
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
