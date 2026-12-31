// The routine setting's promises, checked with made-up steps. No network, no
// keys. The real steps are rows in 0007 and 0012.
//
// Usage: node --import ./scripts/test-alias.mjs --test scripts/routine.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  GENTLE_START,
  helpFor,
  judgeOn,
  routineFor,
  stillJudging,
  tooEarlyUntil,
  treatmentInUse,
} from "../src/lib/routine.ts";
import { tooCloseToStart } from "../src/lib/goal.ts";

const step = (id, more) => ({
  id,
  area: "skin",
  skin_type_id: null,
  hair_type_id: null,
  product_category: id,
  shown_at: "simple",
  helps_with: null,
  skip_if_sensitive: false,
  ...more,
});
const treatment = (id, helps_with, more) =>
  step(id, { shown_at: "standard", helps_with, skip_if_sensitive: true, ...more });
const STEPS = [
  step("cleanser"),
  step("sunscreen"),
  treatment("niacinamide", "shine", { skin_type_id: "oily" }),
  treatment("adapalene", "breakouts", { skin_type_id: "oily" }),
  treatment("slow_start", "breakouts", { product_category: null }),
  step("cold_cloth", { shown_at: "extra" }),
  step("brows", { shown_at: "extra", product_category: null }),
  step("see_a_doctor", { product_category: null }),
  step("clay", { area: "hair", hair_type_id: "wavy", shown_at: "extra" }),
];
const shown = (settings, { inUse = [], sensitive = false } = {}) =>
  routineFor(STEPS, "skin", "oily", sensitive, settings, new Set(inUse)).shown.map(
    (s) => s.id,
  );
const set = (effort, helps_with = null) => ({ effort, helps_with });

test("a picked haircut brings its styling at any setting, and nothing else", () => {
  const hair = (stylesHair) =>
    routineFor(STEPS, "hair", "wavy", false, GENTLE_START, new Set(), stylesHair)
      .shown.map((s) => s.id);
  assert.deepEqual(hair(false), []);
  assert.deepEqual(hair(true), ["clay"]);
  const skin = routineFor(STEPS, "skin", "oily", false, GENTLE_START, new Set(), true);
  assert.deepEqual(skin.shown.map((s) => s.id), ["cleanser", "sunscreen"]);
});

test("everyone starts with the basics only", () => {
  assert.deepEqual(shown(GENTLE_START), ["cleanser", "sunscreen"]);
});

test("Standard adds one treatment, the one asked for", () => {
  assert.deepEqual(shown(set("standard")), ["cleanser", "sunscreen"]);
  assert.deepEqual(shown(set("standard", "shine")), [
    "cleanser",
    "sunscreen",
    "niacinamide",
  ]);
  assert.deepEqual(shown(set("standard", "breakouts")), [
    "cleanser",
    "sunscreen",
    "adapalene",
    "slow_start",
  ]);
});

test("an answer from another skin type adds nothing, not half a treatment", () => {
  const dry = routineFor(STEPS, "skin", "dry", false, set("standard", "breakouts"), new Set());
  assert.deepEqual(dry.shown.map((s) => s.id), ["cleanser", "sunscreen"]);
});

test("Extra adds small things and no second treatment", () => {
  assert.deepEqual(shown(set("extra", "shine")), [
    "cleanser",
    "sunscreen",
    "niacinamide",
    "cold_cloth",
    "brows",
  ]);
});

test("going back to Simple keeps what is in use", () => {
  assert.deepEqual(shown(set("simple", "shine"), { inUse: ["adapalene"] }), [
    "cleanser",
    "sunscreen",
    "adapalene",
  ]);
});

test("sensitive skin gets no treatment at any setting", () => {
  assert.deepEqual(helpFor(STEPS, "oily", false), ["shine", "breakouts"]);
  assert.deepEqual(helpFor(STEPS, "oily", true), []);
  assert.deepEqual(shown(set("extra", "breakouts"), { sensitive: true }), [
    "cleanser",
    "sunscreen",
    "cold_cloth",
    "brows",
  ]);
});

test("safety advice is the same at every setting", () => {
  for (const effort of ["simple", "standard", "extra"]) {
    const { advice } = routineFor(STEPS, "skin", "oily", false, set(effort), new Set());
    assert.deepEqual(advice.map((s) => s.id), ["see_a_doctor"]);
  }
});

const TODAY = "2027-01-10";
const product = (category, more) => ({
  category,
  area: "skin",
  judge_after_weeks: 6,
  never_wait: false,
  ok_before_event: false,
  is_habit: false,
  is_strong: false,
  fills: [],
  ...more,
});
const cloth = product("cold_cloth", {
  area: null,
  judge_after_weeks: null,
  is_habit: true,
  ok_before_event: true,
});
const using = (p) => ({ product: p, product_name: p.category, counted_from: TODAY });

test("a second treatment is noticed, a basic is not", () => {
  const adding = product("adapalene");
  const niacinamide = using(product("niacinamide"));
  assert.equal(treatmentInUse(STEPS, adding, [niacinamide]), niacinamide);
  assert.equal(treatmentInUse(STEPS, adding, [using(product("cleanser"))]), null);
  assert.equal(treatmentInUse(STEPS, adding, [using(product("adapalene"))]), null);
  assert.equal(treatmentInUse(STEPS, product("cleanser"), [niacinamide]), null);
  // One people own already, with no step of its own.
  const retinol = using(product("retinol", { is_strong: true }));
  assert.equal(treatmentInUse(STEPS, adding, [retinol]), retinol);
});

test("a habit has no judging date and never blurs a product", () => {
  assert.equal(judgeOn(using(cloth)), null);
  assert.equal(tooEarlyUntil(using(cloth), TODAY), null);
  assert.equal(stillJudging([using(cloth)], product("niacinamide"), TODAY), null);
});

test("the product still being judged for longest is the one named", () => {
  const short = using(product("a", { judge_after_weeks: 4 }));
  const long = using(product("b", { judge_after_weeks: 12 }));
  assert.equal(stillJudging([short, long], product("c"), TODAY), long);
  assert.equal(
    stillJudging([long], product("c", { area: "hair" }), TODAY),
    null,
  );
});

test("a gentle habit is fine right up to an event, and gua sha is not", () => {
  assert.equal(tooCloseToStart(cloth, TODAY, TODAY), false);
  const guaSha = { ...cloth, ok_before_event: false };
  assert.equal(tooCloseToStart(guaSha, TODAY, "2027-01-20"), true);
});
