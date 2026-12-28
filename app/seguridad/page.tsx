import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/legal/LegalPage";
import { CONTACT_EMAIL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Tu dinero y tus datos están seguros — Inverza",
  description:
    "Cómo protege Inverza tu cuenta y tus datos: no pedimos claves bancarias, contraseñas cifradas, avisos de seguridad, respaldos cifrados y control total de tus datos.",
};

const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

// Solo cosas que la app hace de verdad: si cambia algo aquí, tiene que cambiar en el código.
export default function SecurityPage() {
  return (
    <LegalPage
      title="Tu dinero y tus datos están seguros"
      intro={
        <>
          <p>
            Inverza te ayuda a ordenar tus finanzas, pero <strong>no toca tu dinero</strong>: no es un banco, no se
            conecta a tu banco y no puede mover ni un centavo. Lo que guardamos son los datos que tú anotas. Aquí te
            contamos, sin letra pequeña, cómo los protegemos.
          </p>
        </>
      }
      sections={[
        {
          id: "nunca",
          title: "Lo que nunca te pedimos",
          body: (
            <ul>
              <li>Números de tarjeta, códigos de seguridad ni claves de tu banca en línea.</li>
              <li>Acceso a tus cuentas bancarias. Los archivos del banco que importas se leen <strong>solo en tu navegador</strong>; al servidor llegan únicamente los movimientos que eliges guardar.</li>
              <li>Tu contraseña por correo, WhatsApp o teléfono. Si alguien te la pide en nombre de Inverza, no somos nosotros.</li>
            </ul>
          ),
        },
        {
          id: "contrasena",
          title: "Tu contraseña",
          body: (
            <ul>
              <li>Se guarda con <strong>bcrypt</strong>, un método de cifrado de un solo sentido: nadie puede leerla, ni nosotros.</li>
              <li>Si prefieres, entra con Google y no necesitas otra contraseña.</li>
              <li>Cambiar la contraseña cierra la sesión en todos tus dispositivos y te avisamos por correo.</li>
            </ul>
          ),
        },
        {
          id: "entrar",
          title: "Protección al entrar",
          body: (
            <ul>
              <li>Después de 5 contraseñas incorrectas seguidas bloqueamos la cuenta 15 minutos y te avisamos por correo.</li>
              <li>Limitamos cuántas veces se puede intentar entrar, registrarse o recuperar la contraseña desde una misma conexión, para frenar a quien prueba contraseñas en masa.</li>
              <li>Al crear una cuenta o recuperar la contraseña, Cloudflare Turnstile comprueba que eres una persona y no un programa.</li>
              <li><strong>Te avisamos por correo cuando alguien entra a tu cuenta desde un navegador nuevo</strong>, con el tipo de navegador y el país aproximado.</li>
              <li>Si no marcas «Recordarme», la sesión termina al cerrar el navegador. Y tras 30 minutos sin usar la app, se cierra sola.</li>
              <li>¿Perdiste el teléfono? Desde Perfil cierras la sesión en todos tus dispositivos con un botón.</li>
            </ul>
          ),
        },
        {
          id: "datos",
          title: "Cómo guardamos tus datos",
          body: (
            <ul>
              <li>Toda la conexión va cifrada (HTTPS), desde tu teléfono hasta nuestros servidores.</li>
              <li>La app corre en <strong>Cloudflare</strong> y la base de datos en <strong>Supabase</strong>, que guarda los datos cifrados en disco.</li>
              <li>Cada consulta comprueba que los datos sean tuyos antes de mostrarlos o cambiarlos. Nadie más puede ver tus movimientos, tus fotos ni tus recibos.</li>
              <li>Las fotos de perfil y de recibos se guardan en un almacenamiento privado: solo se muestran a ti, con tu sesión abierta.</li>
            </ul>
          ),
        },
        {
          id: "respaldos",
          title: "Copias de seguridad",
          body: (
            <ul>
              <li>Cada semana hacemos una copia completa de la base de datos, <strong>cifrada con AES-256</strong> antes de guardarla.</li>
              <li>Cada copia se prueba restaurándola en un servidor aparte, para estar seguros de que sirve si algún día hace falta.</li>
              <li>Las copias se borran solas a los 60 días.</li>
            </ul>
          ),
        },
        {
          id: "control",
          title: "Tú tienes el control",
          body: (
            <ul>
              <li><strong>Descarga todos tus datos</strong> cuando quieras desde Perfil → «Descargar mis datos». Te avisamos por correo cada vez, para que sepas si no fuiste tú.</li>
              <li>Descarga tus movimientos en CSV (para Excel) desde Reportes.</li>
              <li>Borra tus movimientos, o tu cuenta completa con fotos incluidas, desde Perfil. Se borra de inmediato.</li>
            </ul>
          ),
        },
        {
          id: "no-hacemos",
          title: "Lo que no hacemos con tus datos",
          body: (
            <ul>
              <li>No los vendemos ni los alquilamos.</li>
              <li>No mostramos publicidad ni usamos rastreadores de publicidad.</li>
              <li>
                Contamos visitas con Cloudflare Web Analytics, sin cookies y sin identificarte. El detalle completo está en
                la <Link href="/privacidad">Política de privacidad</Link>.
              </li>
            </ul>
          ),
        },
        {
          id: "reportar",
          title: "¿Viste algo raro?",
          body: (
            <p>
              Si recibiste un aviso de seguridad que no reconoces, cambia tu contraseña desde Perfil. Si encontraste una
              falla de seguridad en Inverza, escríbenos a {mail}: la revisamos con prioridad y te contamos qué hicimos.
              Si algún incidente afectara tus datos, te avisaríamos por correo sin demora.
            </p>
          ),
        },
      ]}
    />
  );
}
