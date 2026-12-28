import { NextResponse } from "next/server";
import { CAPTURE_ENABLED } from "@/lib/capture/enabled";
import { handleEmailCapture, MAX_EMAIL_BODY, validCaptureSecret } from "@/lib/capture/email-service";
import { prismaEmailCaptureRepo } from "@/lib/capture/repo";
import { errorCode } from "@/lib/capture/errors";
import { logError } from "@/lib/monitoring/log-error";

/**
 * Correos reenviados a la dirección de captura. Solo lo llama el Worker de correo
 * (workers/email-capture) con "X-Capture-Secret". Nunca registra el contenido del correo.
 */
export async function POST(request: Request) {
  if (!CAPTURE_ENABLED) return NextResponse.json({ error: "No disponible" }, { status: 404 });
  const ok = await validCaptureSecret(request.headers.get("x-capture-secret"), process.env.CAPTURE_SECRET);
  if (!ok) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_EMAIL_BODY) {
    return NextResponse.json({ error: "Demasiado grande" }, { status: 413 });
  }
  const text = await request.text().catch(() => "");
  if (text.length > MAX_EMAIL_BODY) return NextResponse.json({ error: "Demasiado grande" }, { status: 413 });
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
  }
  try {
    const res = await handleEmailCapture(prismaEmailCaptureRepo, body);
    return NextResponse.json(res.body, { status: res.status, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    await logError({ source: "server", message: `captura por correo: no se pudo guardar (${errorCode(error)})`, path: "/api/capture/email" });
    return NextResponse.json({ error: "No se pudo guardar" }, { status: 500 });
  }
}
