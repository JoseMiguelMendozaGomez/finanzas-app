// Avisos de Paddle (webhook): empezó la prueba, cobró, falló el cobro, canceló…
// Sin sesión: lo que lo protege es la firma con PADDLE_WEBHOOK_SECRET.
import { verifyPaddleSignature, type PaddleSubscription } from "@/lib/billing/paddle";
import { saveSubscription } from "@/features/billing/store";

export async function POST(request: Request) {
  const secret = process.env.PADDLE_WEBHOOK_SECRET;
  if (!secret) return new Response("No configurado", { status: 503 });

  const raw = await request.text();
  if (raw.length > 512 * 1024) return new Response("Muy grande", { status: 413 });
  const ok = await verifyPaddleSignature(raw, request.headers.get("paddle-signature"), secret);
  if (!ok) return new Response("Firma inválida", { status: 401 });

  let event: { event_type?: string; data?: unknown };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("JSON inválido", { status: 400 });
  }

  // Todos los avisos subscription.* traen la suscripción completa: con eso basta.
  if (typeof event.event_type === "string" && event.event_type.startsWith("subscription.") && event.data) {
    const result = await saveSubscription(event.data as PaddleSubscription);
    // Sin datos del cliente en el log (repo público y logs compartidos).
    console.log(`[paddle] ${event.event_type} → ${result}`);
  }
  return Response.json({ ok: true });
}
