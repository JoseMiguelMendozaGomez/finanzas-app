import { test } from "node:test";
import assert from "node:assert/strict";
import { computeStreaks } from "@/features/achievements/compute";
import { tx, day } from "./helpers";

test("racha: días seguidos hasta hoy (o hasta ayer si hoy aún no anotas)", () => {
  const ts = ["2027-05-07", "2027-05-08", "2027-05-09"].map((d) => tx({ amount: 1, date: d }));
  assert.equal(computeStreaks(ts, day("2027-05-09")).streak, 3);
  assert.equal(computeStreaks(ts, day("2027-05-10")).streak, 3);
  assert.equal(computeStreaks(ts, day("2027-05-11")).streak, 0);
});
