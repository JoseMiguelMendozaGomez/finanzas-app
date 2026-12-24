import type { Instrumentation } from "next";

export function register() {}

/** Errores del servidor (páginas, acciones, rutas): se guardan para verlos en /admin. */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const error = err as Error & { digest?: string };
  const { logError } = await import("@/lib/monitoring/log-error");
  await logError({
    source: "server",
    message: `${error?.name ?? "Error"}: ${error?.message ?? String(err)}`,
    path: `${request.method} ${request.path} (${context.routeType})`,
    digest: error?.digest,
    stack: error?.stack,
  });
};
