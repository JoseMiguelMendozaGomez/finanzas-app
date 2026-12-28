import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/legal/LegalPage";
import { CONTACT_EMAIL, MIN_AGE, OPERATOR } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Política de privacidad — Inverza",
  description: "Qué datos guarda Inverza, para qué, con quién se comparten, cuánto tiempo y cómo ejercer tus derechos.",
};

const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Política de privacidad"
      intro={
        <p>
          Esta política explica qué datos personales trata Inverza, para qué, con quién los compartimos y cómo puedes
          ejercer tus derechos. Se basa en la Ley 81 de 2019 de Protección de Datos Personales de la República de
          Panamá y su reglamento, y respeta principios equivalentes para personas de otros países. La versión corta:
          <strong> guardamos solo lo necesario para que la app funcione, no vendemos tus datos, no mostramos publicidad
          y puedes borrar todo cuando quieras.</strong>
        </p>
      }
      sections={[
        {
          id: "responsable",
          title: "Quién es responsable de tus datos",
          body: (
            <p>
              El responsable del tratamiento es {OPERATOR}. Para cualquier asunto de privacidad escríbenos a {mail}.
            </p>
          ),
        },
        {
          id: "datos",
          title: "Qué datos guardamos",
          body: (
            <>
              <p><strong>De tu cuenta</strong></p>
              <ul>
                <li>Nombre y correo electrónico.</li>
                <li>Contraseña, guardada solo como un código cifrado (hash) que nadie puede leer, ni nosotros.</li>
                <li>Foto de perfil, si subes una.</li>
                <li>Si entras con Google: el identificador de tu cuenta de Google, tu nombre, correo y foto.</li>
                <li>
                  Datos de seguridad: intentos fallidos de inicio de sesión, bloqueos temporales, la fecha en que
                  aceptaste estos documentos y un número interno para cerrar sesiones.
                </li>
                <li>
                  De dónde llegaste al registrarte, si fue desde un enlace nuestro con una etiqueta (por ejemplo, el de
                  un video). Sirve para saber qué publicaciones funcionan.
                </li>
                <li>Los comentarios o reportes que nos envíes desde «Enviar comentario».</li>
                <li>
                  De tu suscripción: su estado (prueba, activa, cancelada), las fechas de cobro, los identificadores que
                  nos da Paddle y el motivo si cancelas y eliges uno. Nunca los datos de tu tarjeta.
                </li>
              </ul>
              <p><strong>Lo que tú registras</strong></p>
              <ul>
                <li>Ingresos y gastos (monto, fecha, categoría, descripción y notas), categorías, reglas y presupuestos.</li>
                <li>
                  Cuentas y tarjetas que creas: nombre, tipo, saldo inicial, límite y días de corte y pago.{" "}
                  <strong>Nunca pedimos números de tarjeta, claves bancarias ni acceso a tu banco.</strong>
                </li>
                <li>Transferencias entre tus cuentas, metas de ahorro y recordatorios.</li>
                <li>Fotos de recibos que adjuntes (se comprimen en tu teléfono antes de subirlas).</li>
                <li>
                  Archivos del banco que importas: el archivo se lee <strong>solo en tu navegador</strong>; al servidor
                  llegan únicamente los movimientos que eliges guardar.
                </li>
              </ul>
              <p><strong>Datos técnicos</strong></p>
              <ul>
                <li>
                  Registros de errores de la app (mensaje del error, página, fecha y, si estabas dentro, el
                  identificador interno de tu cuenta), para detectar y corregir fallas.
                </li>
                <li>
                  Nuestro proveedor de servidores (Cloudflare) procesa tu dirección IP y el tipo de navegador para
                  entregar la app y protegerla de ataques. Usamos tu dirección IP para limitar los intentos de entrar,
                  registrarse o recuperar la contraseña; ese conteo dura un minuto y no se guarda.
                </li>
                <li>
                  Al crear una cuenta o recuperar la contraseña, <strong>Cloudflare Turnstile</strong> revisa señales
                  del navegador (no tus datos de Inverza) para comprobar que no eres un programa automático. No usa
                  cookies de publicidad.
                </li>
              </ul>
              <p><strong>Si activas la captura automática (Apple Pay o correo del banco)</strong></p>
              <ul>
                <li>
                  De cada compra guardamos solo el <strong>comercio, el monto, la fecha y hora y los últimos 4 dígitos</strong>{" "}
                  de la tarjeta, y por dónde llegó (Apple Pay o correo). Al confirmarla se convierte en un gasto normal; si la
                  descartas, se borra a los 30 días.{" "}
                  <strong>No guardamos el texto de los correos ni de los SMS</strong>: se leen al llegar para sacar esos datos
                  y se desechan. Si un correo no se entiende, solo sumamos 1 a un contador.
                </li>
                <li>
                  La clave del atajo se guarda solo como un código cifrado (hash). Puedes revocarla en cualquier momento en{" "}
                  <strong>Perfil › Captura automática › Revocar</strong>: la clave deja de servir y los correos a tu dirección se
                  rechazan.
                </li>
              </ul>
              <p><strong>Si activas los avisos (notificaciones)</strong></p>
              <ul>
                <li>
                  Guardamos los datos técnicos de suscripción que entrega tu navegador para ese dispositivo (una
                  dirección del servicio de avisos y sus claves de cifrado), el tipo de navegador y tu zona horaria, para
                  enviarte los avisos a tu hora. Solo si los activas; los apagas cuando quieras en Perfil, y se borran al
                  cerrar sesión en ese dispositivo o al eliminar la cuenta.
                </li>
              </ul>
              <p>
                Para contar visitas usamos <strong>Cloudflare Web Analytics</strong>: mide de forma agregada qué páginas
                se ven, desde qué país y tipo de dispositivo, <strong>sin cookies</strong> y sin identificarte. No usamos
                publicidad ni rastreo entre sitios.
              </p>
            </>
          ),
        },
        {
          id: "dispositivo",
          title: "Lo que se guarda en tu dispositivo",
          body: (
            <ul>
              <li>Una cookie de sesión, necesaria para mantenerte dentro de tu cuenta.</li>
              <li>Una cookie con tu zona horaria (por ejemplo «America/Panama»), para que «hoy» sea tu día.</li>
              <li>
                Una cookie con un número al azar que marca el navegador donde ya entraste (dura hasta 400 días). Si
                alguien entra desde un navegador sin esa marca, te avisamos por correo.
              </li>
              <li>Si llegaste por un enlace con etiqueta (por ejemplo, el de un video), una cookie que la guarda 30 días.</li>
              <li>
                Preferencias en el navegador: tema claro u oscuro, montos ocultos, la última cuenta que usaste y si ya
                viste avisos de la app.
              </li>
              <li>
                Movimientos que anotas sin internet: quedan en espera en tu navegador hasta que vuelve la señal y se
                suben solos.
              </li>
              <li>Una copia de partes de la app (service worker) para que abra rápido y funcione sin conexión.</li>
            </ul>
          ),
        },
        {
          id: "finalidad",
          title: "Para qué usamos tus datos y con qué base",
          body: (
            <ul>
              <li>
                <strong>Prestarte el servicio</strong> (mostrar tus finanzas, reportes, recordatorios, importar y
                exportar): porque es necesario para cumplir lo que aceptas en los{" "}
                <Link href="/terminos">Términos</Link>, y con tu consentimiento al registrarte.
              </li>
              <li>
                <strong>Seguridad</strong> (bloqueo por intentos fallidos, avisos de cambio de contraseña y de inicio
                de sesión desde un navegador nuevo, cierre de sesiones, registro de errores): por nuestro interés legítimo en proteger tu cuenta y el servicio.
              </li>
              <li>
                <strong>Correos necesarios</strong>: recuperar tu contraseña y avisos de seguridad. No enviamos
                publicidad sin tu permiso.
              </li>
              <li><strong>Cumplir la ley</strong> si una autoridad competente lo exige.</li>
            </ul>
          ),
        },
        {
          id: "proveedores",
          title: "Con quién los compartimos",
          body: (
            <>
              <p>No vendemos ni alquilamos tus datos. Solo los procesan estos proveedores, para que la app funcione:</p>
              <ul>
                <li><strong>Supabase</strong>: base de datos donde se guarda tu cuenta y lo que registras.</li>
                <li><strong>Cloudflare</strong>: servidores que entregan la app y la protegen, y estadísticas de visitas sin cookies (Web Analytics) y verificación anti-robots (Turnstile).</li>
                <li><strong>Resend</strong>: envío de correos de recuperación y de seguridad.</li>
                <li>
                  <strong>Paddle</strong>: cobra la suscripción como vendedor oficial (Merchant of Record). Tu tarjeta la
                  escribes en el formulario de Paddle; Inverza nunca la ve. Paddle trata tus datos de pago según su
                  propia política de privacidad y nos comparte solo el estado de tu suscripción y sus fechas.
                </li>
                <li><strong>Google</strong>: solo si eliges «Continuar con Google».</li>
                <li>
                  <strong>El servicio de avisos de tu navegador</strong> (Google, Apple o Mozilla, según el dispositivo):
                  solo si activas los avisos. Entrega cada aviso cifrado a tu dispositivo; los avisos no incluyen montos.
                </li>
              </ul>
              <p>
                Estos proveedores pueden tener servidores fuera de Panamá o de tu país (por ejemplo, en Estados Unidos).
                Solo trabajamos con empresas que ofrecen medidas de seguridad y confidencialidad reconocidas, y les
                compartimos lo mínimo necesario.
              </p>
            </>
          ),
        },
        {
          id: "conservacion",
          title: "Cuánto tiempo los guardamos",
          body: (
            <ul>
              <li>Tu cuenta y lo que registras: mientras tengas la cuenta.</li>
              <li>
                Al eliminar la cuenta borramos de inmediato tu cuenta, tus registros, fotos y errores asociados. Las
                copias de seguridad semanales (cifradas) pueden conservar tus datos hasta 60 días, cuando se borran
                solas.
              </li>
              <li>Registros de errores: se borran automáticamente a los 30 días.</li>
              <li>Compras capturadas que descartas: se borran a los 30 días. Códigos de confirmación de Gmail: vencen a las 24 horas.</li>
              <li>Comentarios que nos envíes: mientras tengas la cuenta; se borran al eliminarla.</li>
              <li>Enlaces para recuperar la contraseña: vencen en 1 hora.</li>
            </ul>
          ),
        },
        {
          id: "derechos",
          title: "Tus derechos y cómo ejercerlos",
          body: (
            <>
              <p>Donde sea que vivas, puedes:</p>
              <ul>
                <li><strong>Acceder</strong> a tus datos: los ves en la app y descargas una copia completa desde Perfil.</li>
                <li><strong>Rectificar</strong> datos incorrectos: edita tu nombre, foto y registros en la app.</li>
                <li>
                  <strong>Cancelar</strong> (eliminar) tus datos: borra movimientos o la cuenta completa desde Perfil.
                </li>
                <li><strong>Oponerte</strong> a un tratamiento concreto, cuando la ley lo permita.</li>
                <li>
                  <strong>Portabilidad</strong>: descarga una copia completa de tus datos (JSON) desde Perfil →
                  «Descargar mis datos», o tus movimientos en CSV desde Reportes.
                </li>
                <li><strong>Retirar tu consentimiento</strong> en cualquier momento, eliminando tu cuenta.</li>
              </ul>
              <p>
                Para lo que no puedas hacer desde la app, escríbenos a {mail} desde el correo de tu cuenta. Te
                respondemos dentro de los plazos que fija la ley. Si no quedas conforme, en Panamá puedes acudir a la
                Autoridad Nacional de Transparencia y Acceso a la Información (ANTAI), o a la autoridad de protección de
                datos de tu país.
              </p>
            </>
          ),
        },
        {
          id: "seguridad",
          title: "Cómo protegemos tus datos",
          body: (
            <>
            <ul>
              <li>Conexión cifrada (HTTPS) en toda la app.</li>
              <li>Contraseñas guardadas con hash; nunca en texto.</li>
              <li>Bloqueo temporal tras 5 intentos fallidos y aviso por correo.</li>
              <li>Aviso por correo cuando se entra a tu cuenta desde un navegador nuevo o se descarga una copia de tus datos.</li>
              <li>Copia de seguridad semanal de la base, cifrada, que se borra a los 60 días.</li>
              <li>Cambiar la contraseña cierra todas tus sesiones; también puedes cerrarlas a mano desde Perfil.</li>
              <li>Cada consulta verifica que los datos sean tuyos antes de mostrarlos o cambiarlos.</li>
            </ul>
            <p>
              Lo explicamos con más detalle en <Link href="/seguridad">Seguridad</Link>.
            </p>
            </>
          ),
        },
        {
          id: "incidentes",
          title: "Si algo sale mal",
          body: (
            <p>
              Si ocurre un incidente de seguridad que afecte tus datos, te avisaremos sin demora indebida por correo,
              junto con lo que pasó y lo que puedes hacer, y lo informaremos a la autoridad cuando la ley lo exija.
            </p>
          ),
        },
        {
          id: "menores",
          title: "Menores de edad",
          body: (
            <p>
              Inverza es para personas de {MIN_AGE} años o más. No recogemos a sabiendas datos de menores; si crees que un
              menor creó una cuenta, escríbenos y la eliminaremos.
            </p>
          ),
        },
        {
          id: "cambios",
          title: "Cambios a esta política",
          body: (
            <p>
              Si cambiamos esta política de forma importante, te avisaremos dentro de la app o por correo antes de que
              aplique.
            </p>
          ),
        },
        {
          id: "contacto",
          title: "Contacto",
          body: <p>Escríbenos a {mail} para cualquier pregunta sobre tus datos.</p>,
        },
      ]}
    />
  );
}
