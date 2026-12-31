import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/legal/LegalPage";
import { CONTACT_EMAIL, MIN_AGE, OPERATOR } from "@/lib/legal";
import { ANNUAL_PRICE_LABEL, FREE_TRIAL_DAYS, PLAN_PRICE_LABEL, TRIAL_DAYS } from "@/lib/billing/plan";

export const metadata: Metadata = {
  title: "Términos y condiciones — Inverza",
  description: "Las reglas para usar Inverza, qué hace y qué no hace la app, y nuestras responsabilidades.",
};

const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

export default function TermsPage() {
  return (
    <LegalPage
      title="Términos y condiciones"
      intro={
        <>
          <p>
            Estos términos son el acuerdo entre tú y {OPERATOR} («Inverza», «nosotros») para usar la aplicación
            Inverza, en la web o instalada en tu teléfono. Al crear una cuenta o usar la app aceptas estos términos y
            nuestra <Link href="/privacidad" className="text-blue-600 dark:text-blue-400 underline">Política de privacidad</Link>.
            Si no estás de acuerdo, no uses la app.
          </p>
          <p className="rounded-xl border border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200 p-3">
            <strong>Resumen importante:</strong> Inverza es una herramienta para anotar y ordenar tus finanzas
            personales. <strong>No es un banco, no mueve dinero y no da asesoría financiera, contable, legal ni
            fiscal.</strong> Las decisiones que tomes con tu dinero son tuyas.
          </p>
        </>
      }
      sections={[
        {
          id: "servicio",
          title: "Qué es Inverza",
          body: (
            <>
              <p>
                Inverza te permite registrar ingresos y gastos, organizar categorías, cuentas y tarjetas, fijar
                presupuestos y metas de ahorro, crear recordatorios de pago, importar archivos de tu banco y ver reportes.
              </p>
              <p>
                Inverza <strong>no se conecta a tus cuentas bancarias</strong>, no hace pagos ni transferencias reales
                y no guarda datos de tarjetas. Las «cuentas», «tarjetas» y «transferencias» de la app son anotaciones
                que tú haces; no cambian nada en tu banco.
              </p>
            </>
          ),
        },
        {
          id: "asesoria",
          title: "No es asesoría financiera",
          body: (
            <>
              <p>
                Los saldos, totales, presupuestos, alertas, logros, comparaciones, el «día caro» y cualquier otro dato o
                mensaje de la app son <strong>cálculos automáticos hechos con la información que tú escribes</strong>.
                Son una ayuda para ordenarte, no una recomendación de inversión, ahorro, crédito, impuestos ni de
                ninguna otra decisión.
              </p>
              <ul>
                <li>No reemplazan a tu banco: los saldos oficiales son los de tu banco o emisor de tarjeta.</li>
                <li>
                  Las fechas de corte y pago de tarjetas las calcula la app con los días que tú configuras; confirma
                  siempre el monto y la fecha en tu estado de cuenta antes de pagar.
                </li>
                <li>Los recordatorios pueden no llegar (por ejemplo, sin internet o con notificaciones apagadas).</li>
                <li>Para decisiones importantes consulta a un profesional autorizado.</li>
              </ul>
            </>
          ),
        },
        {
          id: "cuenta",
          title: "Tu cuenta",
          body: (
            <ul>
              <li>
                Debes tener al menos {MIN_AGE} años, o la mayoría de edad de tu país si es mayor, para crear una cuenta.
              </li>
              <li>Da un correo real que sea tuyo: lo usamos para recuperar tu contraseña y para avisos de seguridad.</li>
              <li>
                Cuida tu contraseña y no la compartas. Eres responsable de lo que se haga desde tu cuenta. Si crees que
                alguien entró, cambia tu contraseña y usa «Cerrar sesión en todos los dispositivos» en Perfil.
              </li>
              <li>Una cuenta es para una persona. No crees cuentas a nombre de otros sin su permiso.</li>
            </ul>
          ),
        },
        {
          id: "uso",
          title: "Uso aceptable",
          body: (
            <>
              <p>Al usar Inverza te comprometes a no:</p>
              <ul>
                <li>Usar la app para actividades ilegales, lavado de dinero, fraude o para engañar a terceros.</li>
                <li>Subir archivos o fotos con virus, contenido ilegal o datos personales de otras personas sin permiso.</li>
                <li>
                  Intentar entrar a cuentas ajenas, probar contraseñas, saturar el servicio, copiar la app de forma
                  automática o buscar fallas de seguridad sin avisarnos.
                </li>
                <li>Revender, copiar o hacer pasar la app como tuya.</li>
              </ul>
              <p>
                Si encuentras una falla de seguridad, escríbenos a {mail}. Agradecemos los avisos responsables.
              </p>
            </>
          ),
        },
        {
          id: "contenido",
          title: "Tus datos y archivos",
          body: (
            <>
              <p>
                Lo que registras en Inverza (movimientos, notas, fotos de recibos, archivos importados) es tuyo. Nos das
                permiso solo para guardarlo, procesarlo y mostrártelo con el fin de que la app funcione. No lo vendemos
                ni lo usamos para publicidad. Los detalles están en la{" "}
                <Link href="/privacidad">Política de privacidad</Link>.
              </p>
              <p>
                Puedes descargar tus movimientos en CSV desde Reportes y eliminar tu cuenta cuando quieras desde Perfil.
                Te recomendamos guardar tus propias copias: la app no es un archivo oficial de tus finanzas.
              </p>
            </>
          ),
        },
        {
          id: "suscripcion",
          title: "Suscripción, prueba gratis y pagos",
          body: (
            <>
              <p>
                Inverza cuesta <strong>{PLAN_PRICE_LABEL} USD al mes</strong> o{" "}
                <strong>{ANNUAL_PRICE_LABEL} USD al año</strong>, según el plan que elijas. Las cuentas nuevas tienen una{" "}
                <strong>prueba gratis de {FREE_TRIAL_DAYS} días sin registrar ningún medio de pago</strong>. Al terminar
                la prueba no se cobra nada: la cuenta pasa a modo lectura (puedes ver y descargar tus datos) hasta que
                elijas un plan. Cuando eliges un plan, se cobra ese día el primer mes o el primer año y luego{" "}
                <strong>se renueva y se cobra automáticamente cada mes o cada año</strong>, según tu plan, hasta que
                canceles. Si empezaste antes una prueba de {TRIAL_DAYS} días con tarjeta, esa prueba sigue sus propias
                condiciones: si no cancelas antes de que termine, al final se cobra el primer mes o el primer año. En el plan anual te avisamos por correo antes del primer cobro y de cada renovación. Pueden aplicarse
                impuestos según tu país: verás el total antes de pagar.
              </p>
              <p>
                Nuestro proceso de pedidos lo realiza nuestro revendedor en línea <strong>Paddle.com</strong>. Paddle.com
                es el comerciante registrado (<em>Merchant of Record</em>) de todos nuestros pedidos: cobra, emite los
                recibos y atiende las consultas sobre pagos y devoluciones. Al pagar aceptas también los{" "}
                <a href="https://www.paddle.com/legal/checkout-buyer-terms" target="_blank" rel="noopener noreferrer">
                  términos para compradores de Paddle
                </a>
                . Inverza nunca ve ni guarda los datos de tu tarjeta.
              </p>
              <ul>
                <li>
                  <strong>Cancelar:</strong> cuando quieras, desde Perfil → Suscripción. La cancelación vale al final
                  del periodo que ya pagaste (o de la prueba): hasta esa fecha sigues con todo y no se te vuelve a cobrar.
                </li>
                <li>
                  <strong>Reembolsos:</strong> según nuestra <Link href="/reembolsos">Política de reembolsos</Link>.
                </li>
                <li>
                  <strong>Pagos fallidos:</strong> si un cobro no pasa, Paddle lo reintenta durante unos días. Si no se
                  logra cobrar, la suscripción se detiene y tu cuenta queda en modo solo lectura.
                </li>
                <li>
                  <strong>Sin suscripción activa</strong> puedes ver y descargar tus datos, pero no registrar ni editar
                  movimientos. Tus datos no se borran por cancelar; se borran solo si eliminas tu cuenta.
                </li>
                <li>
                  <strong>Cambios de precio:</strong> te avisaremos por correo con al menos 30 días de anticipación, y
                  podrás cancelar antes de que se aplique.
                </li>
                <li>
                  <strong>Cuentas fundadoras:</strong> las cuentas creadas antes de que empezáramos a cobrar siguen
                  gratis, como les prometimos.
                </li>
              </ul>
              <p>
                Podemos mejorar, cambiar o quitar funciones. Si decidimos cerrar el servicio, te avisaremos con al menos
                30 días para que descargues tus datos y dejaremos de cobrarte.
              </p>
            </>
          ),
        },
        {
          id: "disponibilidad",
          title: "Disponibilidad y errores",
          body: (
            <p>
              Hacemos lo posible para que la app funcione bien y tus datos estén seguros, pero se ofrece «tal como está» y
              «según disponibilidad»: puede tener errores, cortes o pérdidas de información por fallas técnicas o de
              nuestros proveedores. Revisa los datos importantes y conserva tus propios respaldos.
            </p>
          ),
        },
        {
          id: "responsabilidad",
          title: "Límite de responsabilidad",
          body: (
            <>
              <p>En la medida en que lo permita la ley aplicable:</p>
              <ul>
                <li>
                  No respondemos por decisiones financieras, pagos atrasados, recargos, intereses, multas o pérdidas que
                  resulten de usar o confiar en los cálculos, alertas o recordatorios de la app.
                </li>
                <li>
                  No respondemos por daños indirectos, lucro cesante o pérdida de datos causados por fallas fuera de
                  nuestro control razonable.
                </li>
                <li>
                  Nuestra responsabilidad total frente a ti, por cualquier causa, se limita al monto que nos hayas pagado
                  en los últimos 12 meses.
                </li>
              </ul>
              <p>
                Nada de esto limita derechos que la ley te reconozca y que no se puedan renunciar, por ejemplo como
                consumidor o como titular de datos personales.
              </p>
            </>
          ),
        },
        {
          id: "terminacion",
          title: "Suspensión y cierre de cuenta",
          body: (
            <>
              <p>Puedes eliminar tu cuenta en cualquier momento desde Perfil → Eliminar mi cuenta.</p>
              <p>
                Podemos suspender o cerrar una cuenta que incumpla estos términos o ponga en riesgo a otros usuarios o al
                servicio. Salvo casos graves o por orden de autoridad, te avisaremos antes por correo.
              </p>
            </>
          ),
        },
        {
          id: "propiedad",
          title: "Propiedad intelectual",
          body: (
            <p>
              El nombre Inverza, el logo, el diseño, los textos, los videos y el código de la app son nuestros o tenemos
              permiso para usarlos. Puedes usar la app para tu uso personal; no puedes copiarla, modificarla ni
              distribuirla sin permiso escrito.
            </p>
          ),
        },
        {
          id: "cambios",
          title: "Cambios a estos términos",
          body: (
            <p>
              Si cambiamos estos términos de forma importante, te avisaremos dentro de la app o por correo antes de que
              apliquen. Si sigues usando Inverza después, entendemos que aceptas la nueva versión; si no estás de
              acuerdo, puedes eliminar tu cuenta.
            </p>
          ),
        },
        {
          id: "ley",
          title: "Ley aplicable y reclamos",
          body: (
            <>
              <p>
                Estos términos se rigen por las leyes de la República de Panamá. Antes de cualquier reclamo formal,
                escríbenos a {mail} para intentar resolverlo de forma directa; respondemos dentro de 15 días hábiles.
              </p>
              <p>
                Si no llegamos a un acuerdo, la disputa se resolverá ante los tribunales competentes de la ciudad de
                Panamá, salvo que la ley de tu país te dé derecho a reclamar ante los tribunales o autoridades de tu
                domicilio como consumidor.
              </p>
            </>
          ),
        },
        {
          id: "contacto",
          title: "Contacto",
          body: <p>Preguntas sobre estos términos: {mail}.</p>,
        },
      ]}
    />
  );
}
