/**
 * Navegadores internos de redes sociales (TikTok, Instagram, Facebook…). Abren los enlaces dentro
 * de la app: no dejan instalar la PWA y suelen perder la sesión al cerrarse. Se detectan por el
 * user agent para sugerir abrir Inverza en Chrome o Safari.
 */

export type InAppApp = "TikTok" | "Instagram" | "Facebook" | "Messenger" | "Threads" | "Snapchat" | "LinkedIn";

const RULES: [RegExp, InAppApp][] = [
  [/musical_ly|BytedanceWebview|TikTok|trill_/i, "TikTok"],
  [/Barcelona/i, "Threads"],
  [/Instagram/i, "Instagram"],
  [/FBAN\/Messenger|FB_IAB\/MESSENGER/i, "Messenger"],
  [/FBAN|FBAV|FB_IAB|FBIOS/i, "Facebook"],
  [/Snapchat/i, "Snapchat"],
  [/LinkedInApp/i, "LinkedIn"],
];

/** Qué app de red social abrió la página, o null si es un navegador normal. */
export function detectInAppBrowser(userAgent: string | null | undefined): InAppApp | null {
  if (!userAgent) return null;
  for (const [re, app] of RULES) if (re.test(userAgent)) return app;
  return null;
}

export function isAndroid(userAgent: string | null | undefined): boolean {
  return !!userAgent && /Android/i.test(userAgent);
}

/**
 * Enlace que en Android abre la misma página en Chrome (si no está, el sistema ofrece otro
 * navegador). Solo rutas de inverza.dev.
 */
export function chromeIntentUrl(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const target = `${url.host}${url.pathname}${url.search}`;
  const fallback = encodeURIComponent(url.toString());
  return `intent://${target}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${fallback};end`;
}
