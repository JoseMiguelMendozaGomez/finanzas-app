/**
 * Punto de entrada del Worker: el de OpenNext (las páginas) más la tarea diaria (cron) que
 * envía los correos de recordatorio. El horario está en "triggers" de wrangler.jsonc.
 */
// eslint-disable-next-line @typescript-eslint/ban-ts-comment -- el archivo existe solo después del build
// @ts-ignore -- lo genera `opennextjs-cloudflare build`
import { default as handler } from "./.open-next/worker.js";

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore -- clases que OpenNext exporta y wrangler espera encontrar
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";

type Env = { AUTH_URL?: string; CRON_SECRET?: string; AUTH_SECRET?: string };
type Ctx = { waitUntil(p: Promise<unknown>): void };

/** Dirección oficial: la vieja de workers.dev y www redirigen aquí, conservando la ruta. */
const CANONICAL_HOST = "inverza.dev";

export default {
  fetch(request: Request, env: Env, ctx: Ctx) {
    const url = new URL(request.url);
    if (url.hostname.endsWith(".workers.dev") || url.hostname === `www.${CANONICAL_HOST}`) {
      url.hostname = CANONICAL_HOST;
      url.protocol = "https:";
      url.port = "";
      return Response.redirect(url.toString(), 301);
    }
    return handler.fetch(request, env, ctx);
  },

  async scheduled(_controller: unknown, env: Env, ctx: Ctx) {
    const base = env.AUTH_URL ?? "https://finanzas-app.internal";
    const secret = env.CRON_SECRET || env.AUTH_SECRET;
    const request = new Request(`${base}/api/cron/reminder-notifications`, {
      headers: { authorization: `Bearer ${secret}` },
    });
    ctx.waitUntil(
      handler.fetch(request, env, ctx).then(async (res: Response) => {
        console.log(`[cron] recordatorios: ${res.status} ${await res.text()}`);
      })
    );
  },
};
