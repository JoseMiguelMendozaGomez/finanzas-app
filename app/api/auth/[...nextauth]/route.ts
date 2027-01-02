import { NextRequest } from "next/server";
import { handlers } from "@/lib/auth/config";
import { headersWithoutSession } from "@/lib/auth/google-callback";

export const { POST } = handlers;

export function GET(request: NextRequest) {
  // Entrar con Google abre siempre la cuenta de ese Google, nunca se une a una sesión anterior.
  if (request.nextUrl.pathname === "/api/auth/callback/google") {
    return handlers.GET(new NextRequest(request.url, { headers: headersWithoutSession(request.headers) }));
  }
  return handlers.GET(request);
}
