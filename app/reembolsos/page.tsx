import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/legal/LegalPage";
import { CONTACT_EMAIL } from "@/lib/legal";
import { ANNUAL_PRICE_LABEL, FREE_TRIAL_DAYS, PLAN_PRICE_LABEL, REFUND_DAYS, TRIAL_DAYS } from "@/lib/billing/plan";

export const metadata: Metadata = {
  title: "Política de reembolsos — Inverza",
  description: `Cuándo y cómo pedir un reembolso de tu suscripción a Inverza.`,
};

const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

export default function ReembolsosPage() {
  return (
    <LegalPage
      title="Política de reembolsos"
      intro={
        <p>
          Inverza cuesta {PLAN_PRICE_LABEL} USD al mes o {ANNUAL_PRICE_LABEL} USD al año, con {FREE_TRIAL_DAYS} días de prueba gratis sin tarjeta. Los pagos los procesa{" "}
          <strong>Paddle.com</strong>, nuestro revendedor oficial (Merchant of Record), que también emite los recibos y
          hace las devoluciones.
        </p>
      }
      sections={[
        {
          id: "prueba",
          title: "Durante la prueba gratis",
          body: (
            <p>
              La prueba de {FREE_TRIAL_DAYS} días no pide tarjeta, así que no se cobra nada: al terminar, tu cuenta pasa
              a modo lectura hasta que elijas un plan. Si empezaste antes una prueba de {TRIAL_DAYS} días con tarjeta y
              cancelas antes de que termine, desde Perfil → Suscripción, nunca se te cobra.
            </p>
          ),
        },
        {
          id: "primer-cobro",
          title: "Primer cobro",
          body: (
            <p>
              Si se te cobró el primer mes, o el primer año del plan anual, e Inverza no es para ti, pide el reembolso dentro de los{" "}
              <strong>{REFUND_DAYS} días</strong> siguientes a ese cobro y te devolvemos el monto completo. Tu
              suscripción se cancela al aprobarse el reembolso.
            </p>
          ),
        },
        {
          id: "renovaciones",
          title: "Renovaciones",
          body: (
            <>
              <p>
                Las renovaciones, mensuales o anuales, no tienen reembolso parcial: al cancelar sigues con todo hasta el
                final del periodo que ya pagaste y no se te vuelve a cobrar. Antes de renovar un plan anual te avisamos
                por correo con unos días de anticipación.
              </p>
              <p>
                Siempre devolvemos el dinero de cobros duplicados o hechos por error, y de cualquier cobro posterior a
                una cancelación.
              </p>
            </>
          ),
        },
        {
          id: "como",
          title: "Cómo pedirlo",
          body: (
            <ul>
              <li>
                Responde el recibo que te envió Paddle, o entra a{" "}
                <a href="https://paddle.net" target="_blank" rel="noopener noreferrer">paddle.net</a> con tu correo.
              </li>
              <li>O escríbenos a {mail} desde el correo de tu cuenta.</li>
              <li>
                Una vez aprobado, el dinero vuelve al mismo medio de pago. Según tu banco, puede tardar de 5 a 10 días
                hábiles en verse.
              </li>
            </ul>
          ),
        },
        {
          id: "ley",
          title: "Tus derechos",
          body: (
            <p>
              Esta política no limita los derechos que te reconozcan las leyes de protección al consumidor de tu país.
              Más detalles en los <Link href="/terminos#suscripcion">Términos</Link>.
            </p>
          ),
        },
      ]}
    />
  );
}
