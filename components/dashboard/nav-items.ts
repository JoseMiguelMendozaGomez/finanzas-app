import { CAPTURE_ENABLED } from "@/lib/capture/enabled";
/**
 * Definición centralizada de los ítems de navegación del dashboard.
 * Usada por Sidebar y cualquier otro componente de navegación.
 */

export interface NavItem {
  label: string;
  href: string;
  /** Nombre del ícono — referenciado en el componente NavIcon */
  icon: NavIconName;
}

export type NavIconName =
  | "dashboard"
  | "wallets"
  | "transactions"
  | "categories"
  | "goals"
  | "reminders"
  | "reports"
  | "profile"
  | "install"
  | "feedback"
  | "inbox";

const ALL_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard",       href: "/dashboard",      icon: "dashboard"     },
  { label: "Por confirmar",   href: "/por-confirmar",  icon: "inbox"         },
  { label: "Cuentas",         href: "/cuentas",        icon: "wallets"       },
  { label: "Resumen",         href: "/resumen",        icon: "transactions"  },
  { label: "Categorías",      href: "/categorias",     icon: "categories"    },
  { label: "Metas de ahorro", href: "/metas",          icon: "goals"         },
  { label: "Recordatorios",   href: "/recordatorios",  icon: "reminders"     },
  { label: "Reportes",        href: "/reportes",       icon: "reports"       },
  { label: "Perfil",          href: "/perfil",         icon: "profile"       },
  { label: "Usar como App",   href: "/usar-como-app",  icon: "install"       },
  { label: "Enviar comentario", href: "/comentarios",  icon: "feedback"      },
];

export const NAV_ITEMS: NavItem[] = CAPTURE_ENABLED
  ? ALL_NAV_ITEMS
  : ALL_NAV_ITEMS.filter((item) => item.href !== "/por-confirmar");
