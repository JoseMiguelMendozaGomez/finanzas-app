// Favoritos de "Anotar rápido": lo que la persona repite, sacado de su propio historial.
// Módulo puro (sin base) para probarlo.

/** Cuántas veces debe repetirse un gasto para volverse favorito. */
export const FAVORITE_MIN_USES = 2;
export const FAVORITE_LIMIT = 6;
export const FAVORITE_DAYS = 90;

export interface FavoriteSource {
  description: string | null;
  categoryId: string;
  categoryName: string;
  categoryIcon: string | null;
  amount: number;
  walletId: string | null;
  date: Date;
}

export interface Favorite {
  key: string;
  /** Lo que se muestra: la descripción o, si no tiene, el nombre de la categoría. */
  label: string;
  description: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string | null;
  amount: number;
  walletId: string | null;
  uses: number;
}

/** "  Café  DURÁN " y "cafe duran" cuentan como lo mismo. */
export function normalizeText(s: string | null): string {
  return (s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Agrupa por descripción + categoría + monto + cuenta; quedan los que se repiten, los más usados primero. */
export function pickFavorites(rows: FavoriteSource[], limit = FAVORITE_LIMIT): Favorite[] {
  const groups = new Map<string, Favorite & { last: number }>();
  for (const r of rows) {
    const cents = Math.round(r.amount * 100);
    const key = `${normalizeText(r.description)}|${r.categoryId}|${cents}|${r.walletId ?? ""}`;
    const time = r.date.getTime();
    const g = groups.get(key);
    if (g) {
      g.uses++;
      if (time > g.last) {
        g.last = time;
        // El texto más reciente es el que se muestra.
        g.description = (r.description ?? "").trim();
        g.label = g.description || r.categoryName;
      }
      continue;
    }
    const description = (r.description ?? "").trim();
    groups.set(key, {
      key,
      label: description || r.categoryName,
      description,
      categoryId: r.categoryId,
      categoryName: r.categoryName,
      categoryIcon: r.categoryIcon,
      amount: cents / 100,
      walletId: r.walletId,
      uses: 1,
      last: time,
    });
  }
  return [...groups.values()]
    .filter((g) => g.uses >= FAVORITE_MIN_USES)
    .sort((a, b) => b.uses - a.uses || b.last - a.last)
    .slice(0, limit)
    .map(({ last: _last, ...f }) => f);
}
