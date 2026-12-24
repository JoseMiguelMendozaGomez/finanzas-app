import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";

/** Foto del recibo de un movimiento: solo para su dueño. */
export async function GET(_request: Request, { params }: { params: Promise<{ transactionId: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return new NextResponse("No autorizado", { status: 401 });

  const { transactionId } = await params;
  const receipt = await prisma.receipt.findFirst({
    where: { transactionId, transaction: { userId } },
  });
  if (!receipt) return new NextResponse("No encontrado", { status: 404 });

  return new NextResponse(new Uint8Array(receipt.data), {
    headers: { "Content-Type": receipt.mimeType, "Cache-Control": "private, max-age=86400" },
  });
}
