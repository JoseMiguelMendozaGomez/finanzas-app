import { PALETTE } from "@/lib/theme/palette";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { HIDE_MONEY_SCRIPT } from "@/lib/hide-money";
import { INSTALL_PROMPT_SCRIPT } from "@/lib/install-prompt";
import { TIME_ZONE_SCRIPT } from "@/lib/utils/timezone";
import { CF_BEACON_SCRIPT, REF_SCRIPT, STALE_ASSET_SCRIPT } from "@/lib/analytics";
import ServiceWorkerRegistration from "@/components/pwa/ServiceWorkerRegistration";
import InAppBrowserNotice from "@/components/pwa/InAppBrowserNotice";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Para que la imagen al compartir (app/opengraph-image.png) tenga dirección completa.
  metadataBase: new URL(process.env.AUTH_URL ?? "https://inverza.dev"),
  title: "Inverza — Controla tus finanzas personales",
  description:
    "Gestiona ingresos, gastos, metas de ahorro y recordatorios desde una sola plataforma. Prueba 7 días gratis, sin tarjeta.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Inverza",
  },
};

export const viewport: Viewport = {
  themeColor: PALETTE.primary,
  // Ocupa toda la pantalla (notch y barra inferior); los márgenes seguros se
  // aplican con env(safe-area-inset-*) en la barra superior, el menú y el contenido.
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <script
          dangerouslySetInnerHTML={{
            __html: STALE_ASSET_SCRIPT + HIDE_MONEY_SCRIPT + INSTALL_PROMPT_SCRIPT + TIME_ZONE_SCRIPT + REF_SCRIPT,
          }}
        />
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
          <ServiceWorkerRegistration />
          {children}
          <InAppBrowserNotice />
        </ThemeProvider>
        {/* Cloudflare Web Analytics: solo en inverza.dev (no en el Worker de prueba ni en local) y nunca en /offline. */}
        {process.env.NODE_ENV === "production" && <script dangerouslySetInnerHTML={{ __html: CF_BEACON_SCRIPT }} />}
      </body>
    </html>
  );
}
