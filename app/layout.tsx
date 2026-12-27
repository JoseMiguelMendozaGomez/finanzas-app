import { PALETTE } from "@/lib/theme/palette";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { HIDE_MONEY_SCRIPT } from "@/lib/hide-money";
import { INSTALL_PROMPT_SCRIPT } from "@/lib/install-prompt";
import { TIME_ZONE_SCRIPT } from "@/lib/utils/timezone";
import { CF_ANALYTICS_TOKEN, REF_SCRIPT } from "@/lib/analytics";
import ServiceWorkerRegistration from "@/components/pwa/ServiceWorkerRegistration";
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
    "Gestiona ingresos, gastos, metas de ahorro y recordatorios desde una sola plataforma. Gratis durante el lanzamiento.",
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
        <script dangerouslySetInnerHTML={{ __html: HIDE_MONEY_SCRIPT + INSTALL_PROMPT_SCRIPT + TIME_ZONE_SCRIPT + REF_SCRIPT }} />
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <ServiceWorkerRegistration />
          {children}
        </ThemeProvider>
        {/* Cloudflare Web Analytics: solo en producción, para no contar las pruebas locales. */}
        {process.env.NODE_ENV === "production" && (
          <script
            defer
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon={JSON.stringify({ token: CF_ANALYTICS_TOKEN })}
          />
        )}
      </body>
    </html>
  );
}
