// Recibe los correos de <alias>@captura.inverza.dev y los manda a la app (POST /api/capture/email).
// Reglas: máx. 200 KB por correo, texto recortado a 20 KB, un solo reintento, timeout corto y
// NUNCA se registra el contenido (ni remitente, ni asunto, ni texto): solo códigos de estado.
import PostalMime from "postal-mime";
import { htmlToText } from "./html-text";

export interface Env {
  APP_URL: string;
  CAPTURE_SECRET: string;
}

const MAX_RAW_BYTES = 200 * 1024;
const MAX_TEXT_CHARS = 20 * 1024;
const TIMEOUT_MS = 8000;

/** "abc+banco@captura.inverza.dev" → "abc" (se ignora la etiqueta +algo). */
export function aliasOf(to: string): string {
  return to.split("@")[0].split("+")[0].trim().toLowerCase();
}

async function post(env: Env, body: string): Promise<number> {
  const res = await fetch(`${env.APP_URL}/api/capture/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Capture-Secret": env.CAPTURE_SECRET },
    body,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return res.status;
}

export default {
  async email(message: ForwardableEmailMessage, env: Env): Promise<void> {
    if (!env.CAPTURE_SECRET || !env.APP_URL) {
      console.log("captura-correo: falta configuración");
      message.setReject("Servicio no disponible");
      return;
    }
    if (message.rawSize > MAX_RAW_BYTES) {
      console.log("captura-correo: descartado por tamaño");
      message.setReject("Mensaje demasiado grande");
      return;
    }
    const alias = aliasOf(message.to);
    if (!/^[a-z0-9]{16}$/.test(alias)) {
      message.setReject("Dirección desconocida");
      return;
    }

    let parsed;
    try {
      parsed = await PostalMime.parse(await new Response(message.raw).arrayBuffer());
    } catch {
      console.log("captura-correo: no se pudo leer el correo");
      return;
    }
    const text = (parsed.text?.trim() ? parsed.text : parsed.html ? htmlToText(parsed.html) : "").slice(0, MAX_TEXT_CHARS);
    const body = JSON.stringify({
      alias,
      from: (parsed.from?.address ?? message.from ?? "").slice(0, 320),
      subject: (parsed.subject ?? "").slice(0, 1000),
      text,
      date: parsed.date ?? null,
    });

    let status = 0;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        status = await post(env, body);
      } catch {
        status = 0; // timeout o red
      }
      if (status !== 0 && status < 500) break; // solo se reintenta una vez ante red caída o 5xx
    }
    console.log(`captura-correo: app respondió ${status || "sin respuesta"}`);
    if (status === 404) message.setReject("Dirección desconocida");
  },
};
