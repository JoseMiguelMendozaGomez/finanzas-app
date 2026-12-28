import Link from "next/link";
import { ThemedLockup } from "@/components/brand/Logo";

interface AppLogoProps {
  /** Si se omite, el logo no es un enlace */
  href?: string;
  size?: "sm" | "md" | "lg";
  /** Se encoge (manteniendo la proporción) si no cabe: barra superior en pantallas angostas. */
  fluid?: boolean;
}

const heightMap = { sm: "h-9", md: "h-12", lg: "h-14" };

export default function AppLogo({ href, size = "md", fluid = false }: AppLogoProps) {
  const logo = <ThemedLockup className={`${heightMap[size]} w-auto${fluid ? " max-w-full" : ""}`} />;
  if (href) {
    return (
      <Link href={href} className={`inline-flex hover:opacity-90 transition-opacity duration-200${fluid ? " max-w-full" : ""}`} aria-label="Inverza — inicio">
        {logo}
      </Link>
    );
  }
  return <div className="inline-flex">{logo}</div>;
}
