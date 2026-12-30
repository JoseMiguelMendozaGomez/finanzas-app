interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

/**
 * Envía un correo vía la API de Resend (sin SDK — un solo fetch).
 * Si no hay RESEND_API_KEY configurada (ej. en desarrollo local sin cuenta
 * de Resend todavía), lo imprime en consola en vez de fallar — así el flujo
 * completo (pedir reset, tomar el link, resetear) se puede probar sin
 * depender de un proveedor de correo real.
 */
/** Logo arriba de cada correo (PNG: Gmail y Outlook no muestran SVG). */
function withLogo(html: string) {
  const base = process.env.AUTH_URL ?? "https://inverza.dev";
  return `<div style="max-width:480px"><img src="${base}/brand/logo-email.png" width="150" height="53" alt="Inverza" style="display:block;margin:0 0 16px"></div>${html}`;
}

/** Devuelve false si Resend no lo aceptó. */
export async function sendEmail({ to, subject, html: body }: SendEmailInput): Promise<boolean> {
  const html = withLogo(body);
  // Se leen en cada envío (no al cargar el módulo): en el Worker de Cloudflare los secretos
  // llegan con la petición.
  const RESEND_API_KEY = process.env.RESEND_API_KEY;
  // Remitente con el dominio verificado en Resend (sin dominio propio, Resend solo entrega
  // al dueño de la cuenta). EMAIL_REPLY_TO es opcional: a dónde llegan las respuestas.
  const EMAIL_FROM = process.env.EMAIL_FROM ?? "Inverza <no-responder@inverza.dev>";
  const EMAIL_REPLY_TO = process.env.EMAIL_REPLY_TO;

  if (!RESEND_API_KEY) {
    console.log(
      `\n[email:dev] No hay RESEND_API_KEY configurada — mostrando el correo en consola.\nPara: ${to}\nAsunto: ${subject}\n${html}\n`
    );
    return true;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: EMAIL_FROM, to, subject, html, ...(EMAIL_REPLY_TO && { reply_to: EMAIL_REPLY_TO }) }),
  });

  if (!res.ok) {
    console.error("Error enviando correo con Resend:", await res.text());
  }
  return res.ok;
}
