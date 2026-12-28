// Nombre legible del navegador y sistema, para los avisos de seguridad ("Chrome en Android").
// Módulo puro (sin APIs de servidor) para poder probarlo.

export function describeBrowser(userAgent: string | null | undefined): string {
  const ua = userAgent ?? "";
  if (!ua) return "un navegador desconocido";

  const browser = ua.includes("InverzaApp")
    ? "la app de Inverza"
    : /Edg(A|iOS)?\//.test(ua)
      ? "Edge"
      : /OPR\/|Opera/.test(ua)
        ? "Opera"
        : ua.includes("SamsungBrowser")
          ? "Samsung Internet"
          : /Firefox\/|FxiOS\//.test(ua)
            ? "Firefox"
            : /Chrome\/|CriOS\//.test(ua)
              ? "Chrome"
              : ua.includes("Safari/")
                ? "Safari"
                : "un navegador";

  const os = /iPhone|iPad|iPod/.test(ua)
    ? "iPhone o iPad"
    : ua.includes("Android")
      ? "Android"
      : ua.includes("Windows")
        ? "Windows"
        : ua.includes("Mac OS X") || ua.includes("Macintosh")
          ? "Mac"
          : ua.includes("CrOS")
            ? "Chromebook"
            : ua.includes("Linux")
              ? "Linux"
              : null;

  return os ? `${browser} en ${os}` : browser;
}

/** País en español a partir del código de Cloudflare (cf-ipcountry). Null si no se sabe. */
export function countryName(code: string | null | undefined): string | null {
  if (!code || !/^[A-Z]{2}$/.test(code) || code === "XX" || code === "T1") return null;
  try {
    return new Intl.DisplayNames(["es"], { type: "region" }).of(code) ?? null;
  } catch {
    return null;
  }
}
