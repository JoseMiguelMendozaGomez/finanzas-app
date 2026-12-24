import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma/client";

export const dynamic = "force-dynamic";

/** Para un monitor externo (UptimeRobot, Better Stack): 200 si la app y la base responden. */
export async function GET() {
  const start = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, db: "ok", ms: Date.now() - start });
  } catch {
    return NextResponse.json({ ok: false, db: "error", ms: Date.now() - start }, { status: 503 });
  }
}
