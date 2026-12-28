import { billingEnabled } from "@/lib/billing/config";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import {
  getProfile,
  getTransactionResetSummary,
} from "@/features/profile/queries";
import ProfileView from "@/components/dashboard/perfil/ProfileView";
import { VAPID_PUBLIC_ENV } from "@/lib/push/config";

export const metadata: Metadata = {
  title: "Perfil — Inverza",
  description: "Administra tu cuenta y preferencias.",
};

export default async function PerfilPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const [profile, resetSummary] = await Promise.all([
    getProfile(session.user.id),
    getTransactionResetSummary(session.user.id),
  ]);
  if (!profile) redirect("/login");

  return (
    <ProfileView
      userId={session.user.id}
      name={profile.name}
      email={profile.email}
      memberSince={profile.createdAt}
      avatarUpdatedAt={profile.avatar?.updatedAt.getTime()}
      transactionCount={resetSummary.transactions}
      linkedReminderCount={resetSummary.linkedReminders}
      hasPassword={profile.hasPassword}
      // Se lee al pedir la página (variable del Worker), no al compilar.
      vapidKey={process.env[VAPID_PUBLIC_ENV] || null}
      pushPayments={profile.pushPayments}
      pushBudgets={profile.pushBudgets}
      pushEvening={profile.pushEvening}
      showSubscription={billingEnabled()}
    />
  );
}
