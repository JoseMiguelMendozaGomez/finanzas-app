import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { logError } from "@/lib/monitoring/log-error";

/** Errores que ve la persona en su navegador (pantalla de "Algo salió mal"). */
const MAX_PER_MINUTE = 30;

export async function POST(req: NextRequest) {
  let body: { message?: unknown; digest?: unknown; path?: unknown; stack?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (typeof body.message !== "string" || !body.message) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  // Freno simple para que nadie llene la base enviando errores falsos.
  const recent = await prisma.errorLog.count({
    where: { source: "client", createdAt: { gt: new Date(Date.now() - 60_000) } },
  });
  if (recent >= MAX_PER_MINUTE) return NextResponse.json({ ok: false }, { status: 429 });

  const session = await auth();
  await logError({
    source: "client",
    message: body.message,
    digest: typeof body.digest === "string" ? body.digest : null,
    path: typeof body.path === "string" ? body.path : null,
    stack: typeof body.stack === "string" ? body.stack : null,
    userId: session?.user?.id ?? null,
  });
  return NextResponse.json({ ok: true });
}
