import { test } from "node:test";
import assert from "node:assert/strict";
import { zonedNow, safeTimeZone, dayParts } from "@/lib/utils/timezone";

const at = (isoUtc: string, tz: string) => dayParts(zonedNow(tz, new Date(isoUtc)));

test("31 de diciembre a las 8 p. m. en Panamá sigue siendo 31 (en UTC ya es 1 de enero)", () => {
  assert.deepEqual(at("2027-01-01T01:00:00Z", "America/Panama"), { year: 2026, month: 11, day: 31 });
});

test("el mismo instante es otro día según el país", () => {
  const instant = "2027-03-10T23:30:00Z";
  assert.deepEqual(at(instant, "America/Panama"), { year: 2027, month: 2, day: 10 });
  assert.deepEqual(at(instant, "Europe/Madrid"), { year: 2027, month: 2, day: 11 });
  assert.deepEqual(at(instant, "Asia/Tokyo"), { year: 2027, month: 2, day: 11 });
  assert.deepEqual(at(instant, "Pacific/Honolulu"), { year: 2027, month: 2, day: 10 });
});

test("horario de verano (Nueva York) y media hora (India)", () => {
  assert.deepEqual(at("2027-07-01T03:30:00Z", "America/New_York"), { year: 2027, month: 5, day: 30 }); // 11:30 p. m. del 30
  assert.equal(zonedNow("Asia/Kolkata", new Date("2027-07-01T18:45:00Z")).getUTCHours(), 0); // 00:15 del 2
});

test("zona inválida o vacía: se usa Panamá", () => {
  assert.equal(safeTimeZone("No/Existe"), "America/Panama");
  assert.equal(safeTimeZone(""), "America/Panama");
  assert.equal(safeTimeZone("Europe/Madrid"), "Europe/Madrid");
});
