// PDF descargable de una parte de la pantalla (p. ej. Reportes), sin el diálogo de imprimir.
// Las librerías se cargan solo al pulsar el botón: no pesan en la carga normal de la página.

import { saveOrShare } from "./save";

const PAGE_W = 210; // A4 en mm
const PAGE_H = 297;
const MARGIN = 12;
const HEADER_H = 14;
const FOOTER_H = 8;

interface PdfOptions {
  fileName: string;
  title: string;
  subtitle?: string;
}

/**
 * Captura `node` y lo guarda como PDF A4. Los saltos de página caen entre los hijos
 * directos de `node` (tarjetas), para no partir una tarjeta por la mitad cuando cabe
 * entera en una hoja. Quien llama debe dejar el contenido listo (sin animaciones).
 */
export async function downloadNodeAsPdf(node: HTMLElement, { fileName, title, subtitle }: PdfOptions) {
  const [{ toCanvas }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);

  // El PDF siempre en tema claro: se quita el oscuro solo mientras se toma la imagen.
  const root = document.documentElement;
  const wasDark = root.classList.contains("dark");
  if (wasDark) root.classList.remove("dark");
  // El PDF lleva los montos reales aunque estén ocultos en pantalla.
  const wasHidden = root.classList.contains("hide-money");
  if (wasHidden) root.classList.remove("hide-money");

  let canvas: HTMLCanvasElement;
  let breaks: number[];
  let tops: number[];
  try {
    await nextFrame();
    const nodeTop = node.getBoundingClientRect().top;
    // Bordes inferiores de cada tarjeta, en px relativos al contenedor.
    const boxes = Array.from(node.children).map((child) => child.getBoundingClientRect());
    breaks = boxes.map((b) => b.bottom - nodeTop);
    tops = boxes.map((b) => b.top - nodeTop);
    canvas = await toCanvas(node, { pixelRatio: 2, backgroundColor: "#ffffff", cacheBust: true });
  } finally {
    if (wasDark) root.classList.add("dark");
    if (wasHidden) root.classList.add("hide-money");
  }

  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const contentW = PAGE_W - MARGIN * 2;
  const contentH = PAGE_H - MARGIN * 2 - HEADER_H - FOOTER_H;
  const cssWidth = node.offsetWidth || canvas.width / 2;
  const mmPerCss = contentW / cssWidth;
  const pagePx = contentH / mmPerCss; // alto de una hoja, en px CSS
  const scale = canvas.width / cssWidth; // px del canvas por px CSS
  const totalPx = canvas.height / scale;

  // Cortes: el último borde de tarjeta que entra en la hoja; si una tarjeta no
  // cabe ni sola, se corta donde termina la hoja.
  const slices: [number, number][] = [];
  let start = 0;
  while (start < totalPx - 1) {
    const limit = start + pagePx;
    let end = Math.min(limit, totalPx);
    if (limit < totalPx) {
      const fit = breaks.filter((b) => b > start + 1 && b <= limit);
      if (fit.length) end = Math.max(...fit);
    }
    slices.push([start, end]);
    // La hoja siguiente empieza donde empieza la próxima tarjeta (sin la sombra de la anterior).
    const nextTop = tops.find((t) => t >= end);
    start = nextTop !== undefined && nextTop - end < 40 ? nextTop : end;
  }

  slices.forEach(([from, to], i) => {
    if (i > 0) pdf.addPage();
    drawHeader(pdf, title, subtitle);

    const piece = document.createElement("canvas");
    piece.width = canvas.width;
    piece.height = Math.max(1, Math.round((to - from) * scale));
    const ctx = piece.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, piece.width, piece.height);
    ctx.drawImage(canvas, 0, Math.round(from * scale), canvas.width, piece.height, 0, 0, canvas.width, piece.height);

    pdf.addImage(piece.toDataURL("image/jpeg", 0.92), "JPEG", MARGIN, MARGIN + HEADER_H, contentW, (to - from) * mmPerCss);

    pdf.setFontSize(8);
    pdf.setTextColor(150);
    pdf.text(`Página ${i + 1} de ${slices.length}`, PAGE_W - MARGIN, PAGE_H - MARGIN + 2, { align: "right" });
    pdf.text("Inverza", MARGIN, PAGE_H - MARGIN + 2);
  });

  await saveOrShare(pdf.output("blob"), fileName);
}

function drawHeader(pdf: import("jspdf").jsPDF, title: string, subtitle?: string) {
  pdf.setFontSize(14);
  pdf.setTextColor(40);
  pdf.text(title, MARGIN, MARGIN + 5);
  if (subtitle) {
    pdf.setFontSize(9);
    pdf.setTextColor(120);
    pdf.text(subtitle, MARGIN, MARGIN + 10);
  }
}

function nextFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}
