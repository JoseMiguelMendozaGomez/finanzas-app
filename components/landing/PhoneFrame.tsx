/** Marco de teléfono para mostrar capturas reales de la app en la portada. */
export default function PhoneFrame({
  src,
  alt,
  priority = false,
  className = "",
}: {
  src: string;
  alt: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`relative rounded-[2.6rem] bg-slate-900 p-2.5 shadow-2xl shadow-blue-900/25 ring-1 ring-slate-900/10 dark:ring-white/15 ${className}`}
    >
      <div className="absolute top-4 left-1/2 -translate-x-1/2 h-5 w-20 rounded-full bg-slate-900 z-10" aria-hidden="true" />
      {/* eslint-disable-next-line @next/next/no-img-element -- imagen estática ya optimizada (webp 640×1385) */}
      <img
        src={src}
        alt={alt}
        width={390}
        height={844}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        className="block w-full h-auto rounded-[2rem] bg-white"
      />
    </div>
  );
}
