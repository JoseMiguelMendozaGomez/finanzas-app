import { auth } from "@/lib/auth/config";

/**
 * Correos con acceso a /admin, separados por coma, en el secreto ADMIN_EMAILS
 * (nunca en wrangler.jsonc, que es público en GitHub).
 */
export function isAdminEmail(email: string | null | undefined) {
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}

export async function getAdminSession() {
  const session = await auth();
  return isAdminEmail(session?.user?.email) ? session : null;
}
