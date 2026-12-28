import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dayKey,
  deliverOnce,
  inSendWindow,
  localToday,
  selectBudgetAlerts,
  selectPaymentAlerts,
  type CardInput,
  type ReminderInput,
} from "@/features/push/schedule";
import type { DayParts } from "@/lib/utils/timezone";

const PA = "America/Panama"; // UTC-5 todo el año
const d = (s: string) => new Date(`${s}T00:00:00Z`); // así se guardan las fechas (medianoche UTC)
const noon = (s: string) => new Date(`${s}T12:00:00Z`); // algunas se guardan a mediodía
const day = (s: string): DayParts => {
  const [y, m, dd] = s.split("-").map(Number);
  return { year: y, month: m - 1, day: dd };
};
const rem = (id: string, due: Date, extra: Partial<ReminderInput> = {}): ReminderInput => ({
  id,
  title: `Pago ${id}`,
  dueDate: due,
  status: "PENDING",
  walletId: null,
  ...extra,
});
const card = (id: string, paymentDay: number, reminderDueDate: Date | null = null): CardInput => ({
  id,
  name: `Visa ${id}`,
  paymentDay,
  reminderDueDate,
});
const kinds = (today: string, r: ReminderInput[], c: CardInput[] = []) =>
  selectPaymentAlerts(day(today), r, c).map((a) => `${a.kind}:${a.refId}`);

test("recordatorios: avisa el día antes y el mismo día, nada más", () => {
  const r = [rem("a", d("2027-03-10")), rem("b", d("2027-03-11")), rem("c", d("2027-03-12")), rem("v", d("2027-03-09"))];
  assert.deepEqual(kinds("2027-03-10", r), ["reminder-0:a", "reminder-1:b"]);
});

test("recordatorios guardados a mediodía UTC cuentan igual", () => {
  assert.deepEqual(kinds("2027-03-10", [rem("a", noon("2027-03-11"))]), ["reminder-1:a"]);
});

test("pagados y de tarjeta no entran como recordatorio normal", () => {
  const r = [rem("p", d("2027-03-10"), { status: "PAID" }), rem("t", d("2027-03-10"), { walletId: "w1" })];
  assert.deepEqual(kinds("2027-03-10", r), []);
});

test("fin de mes: el 31 avisa 'mañana' para el 1 del mes siguiente (y fin de año)", () => {
  assert.deepEqual(kinds("2027-01-31", [rem("a", d("2027-02-01"))]), ["reminder-1:a"]);
  assert.deepEqual(kinds("2027-12-31", [rem("b", d("2028-01-01"))]), ["reminder-1:b"]);
});

test("tarjeta con día de pago 31: 3 días antes y el mismo día, también en meses cortos", () => {
  assert.deepEqual(kinds("2027-03-28", [], [card("x", 31)]), ["card-3:x"]);
  assert.deepEqual(kinds("2027-03-31", [], [card("x", 31)]), ["card-0:x"]);
  assert.deepEqual(kinds("2027-03-29", [], [card("x", 31)]), []);
  // Abril tiene 30: el pago cae el 30.
  assert.deepEqual(kinds("2027-04-27", [], [card("x", 31)]), ["card-3:x"]);
  assert.deepEqual(kinds("2027-04-30", [], [card("x", 31)]), ["card-0:x"]);
});

test("febrero: pago el 30 o 31 cae el 28 (o 29 en bisiesto)", () => {
  assert.deepEqual(kinds("2027-02-25", [], [card("x", 31)]), ["card-3:x"]);
  assert.deepEqual(kinds("2027-02-28", [], [card("x", 30)]), ["card-0:x"]);
  assert.deepEqual(kinds("2028-02-26", [], [card("x", 31)]), ["card-3:x"]);
  assert.deepEqual(kinds("2028-02-29", [], [card("x", 31)]), ["card-0:x"]);
  assert.deepEqual(kinds("2028-02-28", [], [card("x", 31)]), []);
});

test("tarjeta: 3 días antes cruzando de mes (pago el 2)", () => {
  assert.deepEqual(kinds("2027-02-27", [], [card("x", 2)]), ["card-3:x"]);
});

test("tarjeta ya marcada como pagada (su recordatorio pasó al mes siguiente): no avisa", () => {
  assert.deepEqual(kinds("2027-03-12", [], [card("x", 15, d("2027-04-15"))]), []);
  assert.deepEqual(kinds("2027-03-12", [], [card("x", 15, d("2027-03-15"))]), ["card-3:x"]);
  // Recordatorio vencido sin marcar: igual avisa del próximo pago.
  assert.deepEqual(kinds("2027-04-12", [], [card("x", 15, d("2027-03-15"))]), ["card-3:x"]);
});

test("Panamá: a las 23:30 todavía es hoy; a las 00:30 ya es mañana", () => {
  // 23:30 en Panamá del 10 = 04:30 UTC del 11.
  assert.equal(dayKey(localToday(new Date("2027-03-11T04:30:00Z"), PA)), "2027-03-10");
  // 00:30 en Panamá del 11 = 05:30 UTC del 11.
  assert.equal(dayKey(localToday(new Date("2027-03-11T05:30:00Z"), PA)), "2027-03-11");
  // Sin zona guardada se usa Panamá.
  assert.equal(dayKey(localToday(new Date("2027-03-11T04:30:00Z"), null)), "2027-03-10");
});

test("ventana de envío: 9 a. m. hora local", () => {
  assert.equal(inSendWindow(new Date("2027-03-10T14:00:00Z"), PA), true); // 9:00 Panamá
  assert.equal(inSendWindow(new Date("2027-03-10T14:59:00Z"), PA), true);
  assert.equal(inSendWindow(new Date("2027-03-10T15:00:00Z"), PA), false);
  assert.equal(inSendWindow(new Date("2027-03-10T13:00:00Z"), PA), false);
  assert.equal(inSendWindow(new Date("2027-07-10T07:00:00Z"), "Europe/Madrid"), true); // verano UTC+2
});

test("textos sin montos y con enlace interno", () => {
  const [a] = selectPaymentAlerts(day("2027-03-10"), [rem("a", d("2027-03-11"), { title: "Internet" })], []);
  assert.equal(a.payload.title, "Mañana vence: Internet");
  assert.equal(a.payload.url, "/recordatorios");
  assert.doesNotMatch(JSON.stringify(a.payload), /\$|\d+\.\d\d/);
});

test("presupuestos: 80% y 100%, el tope total con su propio texto", () => {
  const alerts = selectBudgetAlerts([
    { refId: "c1", name: "Comida", pct: 79.9 },
    { refId: "c2", name: "Taxi", pct: 80 },
    { refId: "c3", name: "Ocio", pct: 130 },
    { refId: "total", name: "", pct: 100 },
  ]);
  assert.deepEqual(alerts.map((a) => `${a.refId}:${a.level}`), ["c2:80", "c3:100", "total:100"]);
  assert.equal(alerts[0].payload.title, "Llevas el 80% de Taxi este mes");
  assert.equal(alerts[2].payload.title, "Llegaste al límite de tu tope de gasto del mes");
});

test("anti-duplicados: correr dos veces el mismo día no envía dos veces", async () => {
  const claimed = new Set<string>();
  const claim = async (kind: string, refId: string, key: string) => {
    const k = `${kind}|${refId}|${key}`;
    if (claimed.has(k)) return false;
    claimed.add(k);
    return true;
  };
  const sentTitles: string[] = [];
  const send = async (p: { title: string }) => (sentTitles.push(p.title), 1);
  const today = day("2027-03-10");
  const alerts = selectPaymentAlerts(today, [rem("a", d("2027-03-10")), rem("b", d("2027-03-11"))], [card("x", 13)]);
  assert.equal(await deliverOnce(alerts, dayKey(today), claim, send), 3);
  assert.equal(await deliverOnce(alerts, dayKey(today), claim, send), 0);
  assert.equal(sentTitles.length, 3);
  // Al día siguiente el de "mañana" pasa a "hoy": es otro aviso y sí sale.
  const tomorrow = day("2027-03-11");
  const next = selectPaymentAlerts(tomorrow, [rem("b", d("2027-03-11"))], []);
  assert.equal(await deliverOnce(next, dayKey(tomorrow), claim, send), 1);
});
