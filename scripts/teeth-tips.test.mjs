// The teeth tips' promises, checked against the rows in 0019. No network, no
// keys.
//
// Usage: node --import ./scripts/test-alias.mjs --test scripts/teeth-tips.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TOPICS, verdictLabel } from "../src/lib/tip-cards.ts";

const sql = readFileSync(
  new URL("../supabase/migrations/0019_teeth_tips.sql", import.meta.url),
  "utf8",
);

test("the switch is off for everyone", () => {
  assert.match(sql, /show_teeth boolean not null default false/);
});

test("All tips has no teeth section", () => {
  assert.ok(!TOPICS.some((t) => t.value === "teeth"));
});

test("a teeth card points to a dentist, other cards to a doctor", () => {
  assert.equal(verdictLabel({ topic: "teeth", verdict: "doctor" }), "Dentist first");
  assert.equal(verdictLabel({ topic: "eyes", verdict: "doctor" }), "Doctor first");
  assert.equal(verdictLabel({ topic: "teeth", verdict: "skip" }), "Skip");
});
