/**
 * Se vuelve a montar en cada cambio de página: da una entrada suave al contenido
 * (ver .animate-page en globals.css; se apaga si el usuario pide menos movimiento).
 */
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-page">{children}</div>;
}
