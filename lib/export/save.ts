// Guardar un archivo generado en el navegador (CSV, PDF).

/**
 * En el navegador, descarga normal. Dentro de la app (WebView de Android/iOS) un
 * enlace de descarga no hace nada: ahí se abre el menú de compartir del sistema
 * para guardar o enviar el archivo.
 */
export async function saveOrShare(blob: Blob, fileName: string) {
  const inApp = typeof navigator !== "undefined" && navigator.userAgent.includes("InverzaApp");
  if (inApp && typeof navigator.share === "function") {
    const file = new File([blob], fileName, { type: blob.type });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: fileName });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return; // el usuario cerró el menú
      }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
