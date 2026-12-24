/** Envía un error del navegador a /api/log una sola vez por error. */
const sent = new Set<string>();

export function reportClientError(error: Error & { digest?: string }) {
  // Con digest, el error nació en el servidor y onRequestError ya lo guardó.
  if (error.digest) return;
  const key = error.digest ?? error.message;
  if (sent.has(key)) return;
  sent.add(key);
  fetch("/api/log", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: `${error.name}: ${error.message}`,
      digest: error.digest,
      path: window.location.pathname,
      stack: error.stack,
    }),
    keepalive: true,
  }).catch(() => {});
}
