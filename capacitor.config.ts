import type { CapacitorConfig } from "@capacitor/cli";

// App móvil (Android e iOS) de Inverza con Capacitor.
// La app abre la Inverza publicada en el Worker: cada cambio que se publica en la web
// aparece en la app sin pasar otra vez por las tiendas. Solo los cambios nativos
// (permisos, plugins, íconos) piden compilar y subir una versión nueva.
const config: CapacitorConfig = {
  // Identificador en las tiendas: NO cambiar después de publicar.
  appId: "com.inverza.app",
  appName: "Inverza",
  // Carpeta local mínima que Capacitor empaqueta dentro de la app.
  webDir: "mobile-shell",
  // Permite reconocer la app en el servidor (p. ej. para funciones solo-app).
  appendUserAgent: "InverzaApp",
  backgroundColor: "#fff8fc",
  server: {
    url: "https://finanzas-app.proyectos-jose-mendoza.workers.dev",
    cleartext: false,
    // Si al abrir no hay internet, se muestra esta página local en vez de un error.
    errorPath: "offline.html",
  },
};

export default config;
