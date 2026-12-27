/**
 * Redimensiona una imagen en el navegador antes de subirla — las fotos de
 * celular suelen pesar varios MB; esto las deja en un tamaño razonable
 * (máx maxDim de lado) sin depender de ningún servicio externo.
 *
 * Primero intenta createImageBitmap (lee más formatos y respeta la rotación
 * de la cámara); si el navegador no lo tiene o falla, usa <img>. Si falla,
 * el error dice en qué paso ("decodificar", "canvas" o "exportar").
 */
export class ImageReadError extends Error {
  constructor(public step: "decodificar" | "canvas" | "exportar", detail?: string) {
    super(`No se pudo procesar la imagen (${step}${detail ? ": " + detail : ""})`);
    this.name = "ImageReadError";
  }
}

type Source = { draw: CanvasImageSource; width: number; height: number; close?: () => void };

async function decodeWithBitmap(file: Blob): Promise<Source> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  return { draw: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
}

function decodeWithImg(file: Blob): Promise<Source> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ draw: img, width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new ImageReadError("decodificar", "img"));
    };
    img.src = url;
  });
}

export async function resizeImageFile(file: File, maxDim = 512, quality = 0.85): Promise<Blob> {
  let source: Source;
  try {
    source = typeof createImageBitmap === "function" ? await decodeWithBitmap(file) : await decodeWithImg(file);
  } catch (first) {
    try {
      source = await decodeWithImg(file);
    } catch {
      throw new ImageReadError("decodificar", first instanceof Error ? first.name : undefined);
    }
  }

  let { width, height } = source;
  if (!width || !height) throw new ImageReadError("decodificar", "sin tamaño");
  if (width > maxDim || height > maxDim) {
    const scale = maxDim / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ImageReadError("canvas");
  ctx.drawImage(source.draw, 0, 0, width, height);
  source.close?.();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new ImageReadError("exportar");
  return blob;
}
