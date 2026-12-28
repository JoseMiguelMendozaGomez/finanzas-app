import { redirect } from "next/navigation";
import DashboardShell from "@/components/dashboard/DashboardShell";
import { auth } from "@/lib/auth/config";
import { getProfile } from "@/features/profile/queries";
import TermsNotice from "@/components/legal/TermsNotice";
import VerifyEmailNotice from "@/components/verify/VerifyEmailNotice";
import PushSync from "@/components/pwa/PushSync";
import { countPendingExpenses } from "@/features/capture/queries";
import { CAPTURE_ENABLED } from "@/lib/capture/enabled";
import { getAccess } from "@/lib/billing/access";
import BillingNotice from "@/components/billing/BillingNotice";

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
  const [profile, pendingCount, access] = await Promise.all([
    getProfile(sessionUserId),
    CAPTURE_ENABLED ? countPendingExpenses(sessionUserId) : 0,
    getAccess(sessionUserId),
  ]);
  // Cobros activos y nunca empezó la prueba: primero la pantalla de suscripción.
  if (access.kind === "none") redirect("/suscripcion");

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
    <DashboardShell user={user} pendingCount={pendingCount}>
      <PushSync userId={sessionUserId} />
      {profile && !profile.emailVerified && <VerifyEmailNotice email={profile.email} />}
      {profile && !profile.termsAcceptedAt && <TermsNotice />}
      <BillingNotice access={access} />
      {children}
    </DashboardShell>
  );
}
