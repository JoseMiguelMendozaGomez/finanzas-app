import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/prisma/client";
import { photoBytes, receiptKey } from "@/lib/storage/photos";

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

  const bytes = await photoBytes(receipt.data, receiptKey(userId, transactionId));
  if (!bytes) return new NextResponse("No encontrado", { status: 404 });

  return new NextResponse(bytes, {
    headers: { "Content-Type": receipt.mimeType, "Cache-Control": "private, max-age=86400" },
  });
}
