import { redirect } from "next/navigation";
import DashboardShell from "@/components/dashboard/DashboardShell";
import { auth } from "@/lib/auth/config";
import { getProfile } from "@/features/profile/queries";
import TermsNotice from "@/components/legal/TermsNotice";
import VerifyEmailNotice from "@/components/verify/VerifyEmailNotice";
import PushSync from "@/components/pwa/PushSync";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

/**
 * Layout compartido para todas las rutas del dashboard.
 * Server Component — el estado del sidebar mobile vive en DashboardShell (client).
 */
export default async function DashboardLayout({
  children,
}: DashboardLayoutProps) {
  const session = await auth();
  const sessionUserId = session?.user?.id;
  if (!sessionUserId) redirect("/login");

  // El nombre del JWT solo se fija al iniciar sesión — se lee de la base de
  // datos en cada visita para reflejar cambios de perfil sin re-login.
  const profile = sessionUserId ? await getProfile(sessionUserId) : null;

  const user =
    profile && sessionUserId
      ? {
          id: sessionUserId,
          name: profile.name,
          email: profile.email,
          avatarUpdatedAt: profile.avatar?.updatedAt.getTime(),
        }
      : session?.user;

  return (
    <DashboardShell user={user}>
      <PushSync userId={sessionUserId} />
      {profile && !profile.emailVerified && <VerifyEmailNotice email={profile.email} />}
      {profile && !profile.termsAcceptedAt && <TermsNotice />}
      {children}
    </DashboardShell>
  );
}
