"use client";

import { useRouter } from "next/navigation";
import TransactionView from "@/components/dashboard/transactions/TransactionView";
import DashboardOverview from "@/components/dashboard/DashboardOverview";
import type {
  getCategories,
  getTransactionsByType,
} from "@/features/transactions/queries";

type OverviewProps = React.ComponentProps<typeof DashboardOverview>;

export type DashboardHomeProps =
  | { view: "overview"; overview: OverviewProps }
  | {
      view: "income" | "expense";
      categories: Awaited<ReturnType<typeof getCategories>>;
      transactions: Awaited<ReturnType<typeof getTransactionsByType>>;
      total: number;
    };

/** Inicio del dashboard: el resumen, o el registro de ingresos/gastos (?vista=ingreso|gasto). */
export default function DashboardHome(props: DashboardHomeProps) {
  const router = useRouter();

  if (props.view === "overview") return <DashboardOverview {...props.overview} />;

  return (
    <TransactionView
      type={props.view === "income" ? "INCOME" : "EXPENSE"}
      categories={props.categories.categories}
      suggestions={props.categories.suggestions}
      transactions={props.transactions}
      total={props.total}
      onBack={() => router.push("/dashboard")}
    />
  );
}
