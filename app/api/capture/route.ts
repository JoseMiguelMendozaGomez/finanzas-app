import { NextResponse } from "next/server";
import { CAPTURE_ENABLED } from "@/lib/capture/enabled";
import { handleApiCapture, MAX_CAPTURE_BODY } from "@/lib/capture/service";
import { prismaCaptureRepo } from "@/lib/capture/repo";
import { logError } from "@/lib/monitoring/log-error";
import { errorCode } from "@/lib/capture/errors";

/**
 * Captura desde el atajo de Apple Pay (iPhone). Autenticación SOLO con
 * "Authorization: Bearer ivz_..." — sin cookies ni sesión. Ver lib/capture/service.ts.
 */
export async function POST(request: Request) {
  if (!CAPTURE_ENABLED) return NextResponse.json({ error: "No disponible" }, { status: 404 });
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_CAPTURE_BODY) return NextResponse.json({ error: "Cuerpo demasiado grande" }, { status: 413 });
  const text = await request.text().catch(() => "");
  if (text.length > MAX_CAPTURE_BODY) return NextResponse.json({ error: "Cuerpo demasiado grande" }, { status: 413 });
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  try {
    const res = await handleApiCapture(prismaCaptureRepo, { authorization: request.headers.get("authorization"), body });
    return NextResponse.json(res.body, { status: res.status, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    // Sin datos de la compra en el registro (el mensaje de Prisma puede citar valores): solo el código.
    await logError({ source: "server", message: `captura: no se pudo guardar (${errorCode(error)})`, path: "/api/capture" });
    return NextResponse.json({ error: "No se pudo guardar" }, { status: 500 });
  }
}
