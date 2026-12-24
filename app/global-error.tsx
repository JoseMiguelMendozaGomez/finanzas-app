"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/monitoring/report-client-error";

/** Último recurso: falla el layout principal, así que no hay estilos de la app. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportClientError(error), [error]);

  return (
    <html lang="es">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div style={{ maxWidth: 420, textAlign: "center", padding: 24 }}>
          <h1>Algo salió mal</h1>
          <p>Ya nos llegó el aviso del error. Tus datos están a salvo; intenta de nuevo en un momento.</p>
          <button type="button" onClick={reset} style={{ padding: "10px 20px", borderRadius: 12, cursor: "pointer" }}>
            Reintentar
          </button>
        </div>
      </body>
    </html>
  );
}
