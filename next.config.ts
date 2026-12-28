import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  // No dejar que otros sitios metan la app en un marco, ni cargar plugins o cambiar la base de enlaces.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  // Fotos de perfil y recibos: si el navegador no puede reducirlas se envían tal cual (máx. 3 MB,
  // lo revisa el servidor). Por defecto Next acepta solo 1 MB por envío.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // Paquetes de desarrollo que el rastreo de archivos copiaba al servidor y que, en el Worker
  // de Cloudflare, inflaban el paquete de ~3 MiB a ~19 MiB (OpenNext empaqueta cada .wasm
  // rastreado). La app no los usa en producción: el CLI de Prisma y su base local (pglite),
  // el simulador de wrangler (miniflare) y el generador de imágenes de Next (next/og).
  outputFileTracingExcludes: {
    "*": [
      "node_modules/prisma/**",
      "node_modules/@prisma/dev/**",
      "node_modules/@electric-sql/**",
      "node_modules/miniflare/**",
      "node_modules/wrangler/**",
      "node_modules/next/dist/compiled/@vercel/og/**",
      "node_modules/next/dist/compiled/@mswjs/**",
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      // La ventana de pago de Paddle puede abrir PayPal en otra ventana: aquí se permite que se
      // comuniquen (va después para reemplazar el valor general).
      {
        source: "/suscripcion",
        headers: [{ key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" }],
      },
    ];
  },
};

export default nextConfig;
