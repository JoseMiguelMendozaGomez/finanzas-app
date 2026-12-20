/**
 * Valores hex de la paleta "Ciruela renovada" para los lugares que no pueden usar las
 * variables CSS de app/globals.css: el manifiesto y el color de la barra del navegador,
 * el selector de color de categorías y los colores que se guardan en la base.
 * Son los mismos tonos que las escalas OKLCH de globals.css: si cambias uno allá, cámbialo aquí.
 */
export const PALETTE = {
  primary: "#a04c90", // blue-600 (ciruela)
  primaryDark: "#853a77", // blue-700
  background: "#fff8fc", // slate-50
  muted: "#777175", // slate-500
} as const;

/** Colores para categorías: armonizan con la paleta y se distinguen entre sí en los gráficos. */
export const CATEGORY_COLORS = [
  "#853a77", // ciruela 700
  "#c76b3f", // durazno 500
  "#008655", // verde 600
  "#ba64a9", // ciruela 500
  "#df4f54", // rojo 500
  "#bc7600", // ámbar 500
  "#7d5ab5", // violeta 600
  "#df8a63", // durazno 400
  "#53204a", // ciruela 900
  "#777175", // neutro 500
] as const;
