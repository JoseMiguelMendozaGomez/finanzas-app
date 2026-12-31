/**
 * Analítica respetuosa con la privacidad:
 * - Cloudflare Web Analytics (sin cookies): visitas, de dónde llegan, país, dispositivo.
 * - Origen del registro: un enlace con ?ref=tiktok-video1 deja una cookie propia por 30 días
 *   y, si la persona crea su cuenta, se guarda en User.signupSource. Se ve en /admin.
 */

/** Token público (va visible en la página, no es un secreto). */
export const CF_ANALYTICS_TOKEN = "5bbbf2231750415689c4fb6a386a44e5";

/** Hosts donde se cuentan visitas: el Worker de prueba y localhost no ensucian las cifras. */
export const ANALYTICS_HOSTS = ["inverza.dev", "www.inverza.dev"];

/**
 * Carga el beacon de Cloudflare solo en producción real y nunca en /offline (esa página la
 * descarga el service worker para tenerla guardada; no es una visita). `spa: true` cuenta
 * también los cambios de página sin recarga (ej. del inicio a /registro con los botones).
 */
export const CF_BEACON_SCRIPT = `(function(){try{if(${JSON.stringify(ANALYTICS_HOSTS)}.indexOf(location.hostname)<0||location.pathname==="/offline")return;var s=document.createElement("script");s.defer=true;s.src="https://static.cloudflareinsights.com/beacon.min.js";s.setAttribute("data-cf-beacon",${JSON.stringify(JSON.stringify({ token: CF_ANALYTICS_TOKEN, spa: true }))});document.body.appendChild(s)}catch(e){}})();`;

/**
 * Después de publicar una versión nueva, una página guardada puede pedir CSS o JS que ya no
 * existen (404) y verse sin estilos. Si pasa, se recarga una sola vez desde la red.
 */
export const STALE_ASSET_SCRIPT = `window.addEventListener("error",function(e){var t=e.target;if(!t||(t.tagName!=="LINK"&&t.tagName!=="SCRIPT"))return;var u=t.href||t.src||"";if(u.indexOf("/_next/static/")<0)return;try{if(sessionStorage.getItem("inverza-stale-reload"))return;sessionStorage.setItem("inverza-stale-reload","1")}catch(x){return}location.reload()},true);`;

export const REF_COOKIE = "inverza-ref";

/** Solo letras, números, guiones y guion bajo; hasta 40 caracteres. */
export function cleanRef(value: string | null | undefined): string | null {
  if (!value) return null;
  const v = value.trim().toLowerCase();
  return /^[a-z0-9_-]{1,40}$/.test(v) ? v : null;
}

/** Guarda el primer ?ref= que trae la persona (no lo pisa si ya había uno). */
export const REF_SCRIPT = `try{var r=new URLSearchParams(location.search).get("ref");if(r&&/^[a-z0-9_-]{1,40}$/i.test(r)&&document.cookie.indexOf("${REF_COOKIE}=")<0)document.cookie="${REF_COOKIE}="+r.toLowerCase()+";path=/;max-age=2592000;samesite=lax"}catch(e){}`;
