/**
 * Punto de entrada del Worker: el de OpenNext (las páginas) más la tarea diaria (cron) que
 * envía los correos de recordatorio, más la de cada hora que envía los avisos push. Los horarios
 * están en "triggers" de wrangler.jsonc.
 */
// eslint-disable-next-line @typescript-eslint/ban-ts-comment -- el archivo existe solo después del build
// @ts-ignore -- lo genera `opennextjs-cloudflare build`
import { default as handler } from "./.open-next/worker.js";

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore -- clases que OpenNext exporta y wrangler espera encontrar
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";

type Env = { AUTH_URL?: string; CRON_SECRET?: string; AUTH_SECRET?: string; APP_ENV?: string };
type Ctx = { waitUntil(p: Promise<unknown>): void };

/** Dirección oficial: la vieja de workers.dev y www redirigen aquí, conservando la ruta. */
const CANONICAL_HOST = "inverza.dev";

/** Debe coincidir con "triggers" de wrangler.jsonc. */
const PUSH_CRON = "0 * * * *";

export default {
  async fetch(request: Request, env: Env, ctx: Ctx) {
    // Worker de prueba (finanzas-app-staging): sin redirección a producción y fuera de Google.
    if (env.APP_ENV === "staging") {
      const res: Response = await handler.fetch(request, env, ctx);
      const out = new Response(res.body, res);
      out.headers.set("X-Robots-Tag", "noindex, nofollow");
      return out;
    }
    const url = new URL(request.url);
    if (url.hostname.endsWith(".workers.dev") || url.hostname === `www.${CANONICAL_HOST}`) {
      url.hostname = CANONICAL_HOST;
      url.protocol = "https:";
      url.port = "";
      return Response.redirect(url.toString(), 301);
    }
    return handler.fetch(request, env, ctx);
  },

  async scheduled(controller: { cron: string }, env: Env, ctx: Ctx) {
    const base = env.AUTH_URL ?? "https://finanzas-app.internal";
    const secret = env.CRON_SECRET || env.AUTH_SECRET;
    // "0 * * * *" (cada hora): avisos push a quien son las 9 en su zona. El otro: correos del día.
    const [path, label] =
      controller.cron === PUSH_CRON ? ["/api/cron/push", "avisos push"] : ["/api/cron/reminder-notifications", "recordatorios"];
    const request = new Request(`${base}${path}`, {
      headers: { authorization: `Bearer ${secret}` },
    });
    ctx.waitUntil(
      handler.fetch(request, env, ctx).then(async (res: Response) => {
        // Solo conteos (sin datos de nadie).
        console.log(`[cron] ${label}: ${res.status} ${await res.text()}`);
      })
    );
  },
};
