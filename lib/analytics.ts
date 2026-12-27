/**
 * Analítica respetuosa con la privacidad:
 * - Cloudflare Web Analytics (sin cookies): visitas, de dónde llegan, país, dispositivo.
 * - Origen del registro: un enlace con ?ref=tiktok-video1 deja una cookie propia por 30 días
 *   y, si la persona crea su cuenta, se guarda en User.signupSource. Se ve en /admin.
 */

/** Token público (va visible en la página, no es un secreto). */
export const CF_ANALYTICS_TOKEN = "5bbbf2231750415689c4fb6a386a44e5";

export const REF_COOKIE = "inverza-ref";

/** Solo letras, números, guiones y guion bajo; hasta 40 caracteres. */
export function cleanRef(value: string | null | undefined): string | null {
  if (!value) return null;
  const v = value.trim().toLowerCase();
  return /^[a-z0-9_-]{1,40}$/.test(v) ? v : null;
}

/** Guarda el primer ?ref= que trae la persona (no lo pisa si ya había uno). */
export const REF_SCRIPT = `try{var r=new URLSearchParams(location.search).get("ref");if(r&&/^[a-z0-9_-]{1,40}$/i.test(r)&&document.cookie.indexOf("${REF_COOKIE}=")<0)document.cookie="${REF_COOKIE}="+r.toLowerCase()+";path=/;max-age=2592000;samesite=lax"}catch(e){}`;
