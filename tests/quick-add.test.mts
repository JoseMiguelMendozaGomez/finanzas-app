import { test } from "node:test";
import assert from "node:assert/strict";
import { pickFavorites, normalizeText, FAVORITE_LIMIT, type FavoriteSource } from "@/features/quick/favorites";
import { selectEveningAlert, inEveningWindow, EVENING_HOUR } from "@/features/push/schedule";

const day = (d: number) => new Date(Date.UTC(2026, 11, d));
const row = (p: Partial<FavoriteSource>): FavoriteSource => ({
  description: "Café Durán",
  categoryId: "c-comida",
  categoryName: "Comida",
  categoryIcon: "food",
  amount: 3.5,
  walletId: null,
  date: day(1),
  ...p,
});

test("favoritos: hace falta repetir 2 veces", () => {
  assert.equal(pickFavorites([row({})]).length, 0);
  const favs = pickFavorites([row({}), row({ date: day(2) })]);
  assert.equal(favs.length, 1);
  assert.equal(favs[0].uses, 2);
  assert.equal(favs[0].amount, 3.5);
});

test("favoritos: mayúsculas, tildes y espacios cuentan como lo mismo; se muestra el texto más reciente", () => {
  const favs = pickFavorites([row({ description: "cafe  duran", date: day(1) }), row({ description: "Café Durán", date: day(5) })]);
  assert.equal(favs.length, 1);
  assert.equal(favs[0].label, "Café Durán");
  assert.equal(normalizeText("  Café  DURÁN "), "cafe duran");
});

test("favoritos: distinto monto, categoría o cuenta son favoritos distintos", () => {
  const favs = pickFavorites([
    row({}), row({}),
    row({ amount: 4 }), row({ amount: 4 }),
    row({ walletId: "w1" }), row({ walletId: "w1" }),
    row({ categoryId: "c-otro", categoryName: "Otros" }), row({ categoryId: "c-otro", categoryName: "Otros" }),
  ]);
  assert.equal(favs.length, 4);
});

test("favoritos: sin descripción se nombra por la categoría", () => {
  const favs = pickFavorites([row({ description: null, amount: 5 }), row({ description: "", amount: 5 })]);
  assert.equal(favs.length, 1);
  assert.equal(favs[0].label, "Comida");
});

test("favoritos: los más usados primero y como mucho 6", () => {
  const rows: FavoriteSource[] = [];
  for (let i = 0; i < 8; i++) for (let k = 0; k < 2 + i; k++) rows.push(row({ description: `Gasto ${i}`, date: day(k + 1) }));
  const favs = pickFavorites(rows);
  assert.equal(favs.length, FAVORITE_LIMIT);
  assert.equal(favs[0].label, "Gasto 7");
  assert.ok(favs.every((f, i) => i === 0 || favs[i - 1].uses >= f.uses));
});

test("aviso de la noche: solo si no anotó gastos hoy, y abre Anotar rápido", () => {
  assert.equal(selectEveningAlert(3).length, 0);
  const [a] = selectEveningAlert(0);
  assert.equal(a.kind, "evening");
  assert.equal(a.payload.url, "/anotar");
  assert.ok(!/\$\d/.test(a.payload.title + a.payload.body), "sin montos en la pantalla bloqueada");
});

test("aviso de la noche: a las 20 hora de Panamá (UTC-5)", () => {
  assert.equal(EVENING_HOUR, 20);
  assert.equal(inEveningWindow(new Date("2026-12-29T01:30:00Z"), "America/Panama"), true); // 20:30 en Panamá
  assert.equal(inEveningWindow(new Date("2026-12-29T00:30:00Z"), "America/Panama"), false); // 19:30
  assert.equal(inEveningWindow(new Date("2026-12-29T01:30:00Z"), null), true); // sin zona = Panamá
});
