const faqs = [
  {
    q: "¿Tengo que conectar mi cuenta del banco?",
    a: "No. Anotas tus movimientos a mano o subes el archivo CSV que descargas de tu banca en línea. Nunca te pedimos la clave de tu banco.",
  },
  {
    q: "¿Mis datos están seguros?",
    a: "Todo viaja cifrado (HTTPS), tu contraseña se guarda protegida y solo tú puedes ver tus movimientos. No vendemos ni alquilamos tus datos.",
  },
  {
    q: "¿Cuánto cuesta?",
    a: "Es gratis durante el lanzamiento, sin tarjeta de crédito. Si algún día hay planes de pago, te avisaremos con al menos 30 días y seguirá habiendo una opción gratis.",
  },
  {
    q: "¿Funciona sin internet?",
    a: "Sí. Puedes anotar gastos sin conexión y se guardan en cuanto vuelve la señal.",
  },
  {
    q: "¿Hay app para el teléfono?",
    a: "Inverza se instala desde el navegador en Android y iPhone, en un minuto, y queda en tu pantalla de inicio como cualquier app.",
  },
  {
    q: "¿Puedo borrar mi cuenta?",
    a: "Cuando quieras, desde tu perfil. Se borra todo: movimientos, metas y recordatorios.",
  },
];

export default function Faq() {
  return (
    <section className="py-24 px-6 bg-white dark:bg-slate-800">
      <div className="max-w-3xl mx-auto">
        <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-slate-50 tracking-tight text-center mb-10">
          Preguntas frecuentes
        </h2>
        <div className="divide-y divide-slate-200 dark:divide-slate-700 border-y border-slate-200 dark:border-slate-700">
          {faqs.map((f) => (
            <details key={f.q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-900 dark:text-slate-100 [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="text-blue-600 dark:text-blue-400 text-xl leading-none transition-transform group-open:rotate-45" aria-hidden="true">
                  +
                </span>
              </summary>
              <p className="mt-3 text-slate-600 dark:text-slate-400 leading-relaxed">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
