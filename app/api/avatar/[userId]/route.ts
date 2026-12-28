import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { getAvatar } from "@/features/profile/queries";
import { avatarKey, photoBytes } from "@/lib/storage/photos";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return new NextResponse("No autorizado", { status: 401 });
  }

  const { userId } = await params;
  // Cada quien ve solo su foto (la app no tiene perfiles públicos).
  if (userId !== session.user.id) {
    return new NextResponse("No encontrado", { status: 404 });
  }
  const avatar = await getAvatar(userId);
  if (!avatar) {
    return new NextResponse("No encontrado", { status: 404 });
  }

  const bytes = await photoBytes(avatar.data, avatarKey(userId));
  if (!bytes) {
    return new NextResponse("No encontrado", { status: 404 });
  }

  return new NextResponse(bytes, {
    headers: {
      "Content-Type": avatar.mimeType,
      "Cache-Control": "private, max-age=86400",
    },
  });
}
