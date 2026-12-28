// The rules for "start with what you own", checked with made-up products. No
// network, no keys. The real kinds are rows in 0007, 0012 and 0015.
//
// Usage: node --import ./scripts/test-alias.mjs --test scripts/owned.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  USED_FOR,
  dayPlan,
  findGap,
  guessKind,
  holdReason,
  problemsIn,
} from "../src/lib/owned.ts";
import { GENTLE_START, judgeOn } from "../src/lib/routine.ts";

const TODAY = "2027-01-10";
const LONG_AGO = "2026-08-01";

const kind = (category, more) => ({
  category,
  name: category,
  area: "skin",
  judge_after_weeks: 6,
  never_wait: false,
  ok_before_event: false,
  is_habit: false,
  is_strong: false,
  is_scrub: false,
  night_only: false,
  is_prescription: false,
  use_when: "both",
  use_order: 20,
  fills: [],
  name_words: [],
  ...more,
});
const KINDS = [
  kind("cleanser", { use_order: 10, fills: ["cleanser"], name_words: ["cleanser"] }),
  kind("acne_wash", {
    use_order: 10, fills: ["cleanser"], is_strong: true, name_words: ["salicylic cleanser"],
  }),
  kind("scrub", { use_order: 12, is_scrub: true, name_words: ["scrub"] }),
  kind("acid", { use_order: 22, is_strong: true, name_words: ["salicylic"] }),
  kind("retinol", { use_order: 24, is_strong: true, night_only: true, name_words: ["retinol"] }),
  kind("niacinamide", { name_words: ["niacinamide"] }),
  kind("vitamin_c", { name_words: ["vitamin c"] }),
  kind("prescription", { use_order: 26, is_prescription: true, never_wait: true }),
  kind("moisturizer", {
    use_order: 30, fills: ["moisturizer"], ok_before_event: true, name_words: ["lotion", "moisturizer"],
  }),
  kind("moisturizer_spf", {
    use_order: 38, fills: ["moisturizer", "sunscreen"], ok_before_event: true, never_wait: true,
    name_words: ["moisturizer spf"],
  }),
  kind("sunscreen", {
    use_order: 40, fills: ["sunscreen"], ok_before_event: true, never_wait: true, name_words: ["spf"],
  }),
  kind("shampoo", { area: "hair", use_when: "wash", use_order: 10, name_words: ["shampoo"] }),
];
const k = (category) => KINDS.find((x) => x.category === category) ?? null;
const own = (category, schedule = "both", counted_from = LONG_AGO) => ({
  id: category,
  product_name: category,
  schedule,
  counted_from,
  product: k(category),
});

const step = (category, more) => ({
  id: category,
  area: "skin",
  skin_type_id: null,
  product_category: category,
  shown_at: "simple",
  helps_with: null,
  skip_if_sensitive: false,
  ...more,
});
const STEPS = [
  step("cleanser", { skin_type_id: "oily" }),
  step("moisturizer", { skin_type_id: "oily" }),
  step("sunscreen"),
  step("niacinamide", { shown_at: "standard", helps_with: "shine", skip_if_sensitive: true }),
];
const at = (active, shelf = [], more) => ({
  active,
  shelf,
  steps: STEPS,
  settings: GENTLE_START,
  isSensitive: false,
  event: null,
  today: TODAY,
  kinds: KINDS,
  skinType: "oily",
  ...more,
});
const BASICS = [own("cleanser"), own("moisturizer"), own("sunscreen", "am")];

test("a name is matched on whole words, and the closest match wins", () => {
  const guess = (n) => guessKind(n, KINDS)?.category ?? null;
  assert.equal(guess("CeraVe Hydrating Cleanser"), "cleanser");
  assert.equal(guess("Salicylic Acid 2% CLEANSER"), "acne_wash");
  assert.equal(guess("Daily Moisturizer, SPF 30"), "moisturizer_spf");
  assert.equal(guess("Daily Moisturizer SPF 15"), "moisturizer");
  assert.equal(guess("Scrubbing brush"), null);
  assert.equal(guess(""), null);
});

test("a tie or a body product is not guessed", () => {
  assert.equal(guessKind("Niacinamide lotion", KINDS), null);
  assert.equal(guessKind("Body lotion", KINDS), null);
});

test("the day runs in order, with twice-a-day products in both halves", () => {
  const unknown = { ...own("mystery", "am"), product: null };
  const plan = dayPlan([
    own("sunscreen", "am"),
    unknown,
    own("shampoo", "wash"),
    own("moisturizer"),
    own("retinol", "pm"),
    own("cleanser"),
  ]);
  const ids = (l) => l.map((i) => i.id);
  assert.deepEqual(ids(plan.morning), ["cleanser", "moisturizer", "sunscreen", "mystery"]);
  assert.deepEqual(ids(plan.night), ["cleanser", "retinol", "moisturizer"]);
  assert.deepEqual(ids(plan.wash), ["shampoo"]);
});

const fixes = (active, sensitive = false) =>
  problemsIn(active, sensitive).map((p) => [p.item.id, p.fix]);

test("two strong products: the newer one is put away", () => {
  assert.deepEqual(
    fixes([own("acid", "pm", "2026-12-20"), own("retinol", "pm", LONG_AGO)]),
    [["acid", "put_away"]],
  );
});

test("a prescription is never the one to change", () => {
  assert.deepEqual(
    fixes([own("retinol", "pm", LONG_AGO), own("prescription", "am", "2027-01-01"), own("scrub", "pm")]),
    [["retinol", "put_away"], ["scrub", "put_away"]],
  );
  assert.deepEqual(fixes([own("prescription", "am")], true), []);
  assert.equal(judgeOn(own("prescription")), null);
});

test("wrong time of day", () => {
  assert.deepEqual(fixes([own("retinol", "am")]), [["retinol", "to_night"]]);
  assert.deepEqual(fixes([own("sunscreen", "pm")]), [["sunscreen", "to_morning"]]);
  assert.deepEqual(fixes([own("moisturizer_spf", "both")]), []);
});

test("scrubs and sensitive skin", () => {
  assert.deepEqual(fixes([own("scrub", "pm")]), []);
  assert.deepEqual(fixes([own("scrub", "pm"), own("acid", "pm")]), [["scrub", "put_away"]]);
  assert.deepEqual(fixes([own("scrub", "pm"), own("acid", "pm")], true), [
    ["scrub", "put_away"],
    ["acid", "put_away"],
  ]);
});

test("two of the same job clash only at the same time of day", () => {
  const second = { ...own("moisturizer", "pm"), id: "night_cream" };
  assert.deepEqual(fixes([own("moisturizer", "am"), second]), []);
  assert.deepEqual(fixes([own("moisturizer", "both"), second]), [["night_cream", "put_away"]]);
  assert.deepEqual(fixes([own("cleanser"), own("acne_wash", "pm")]), []);
});

test("a tidy routine has nothing to change and nothing missing", () => {
  assert.deepEqual(fixes(BASICS), []);
  assert.deepEqual(findGap(at(BASICS)), { gap: null, heldFor: null });
});

test("one gap at a time, sunscreen first, owned before bought", () => {
  assert.equal(findGap(at([])).gap.basic, "sunscreen");
  const { gap } = findGap(at([own("sunscreen", "am")], [own("cleanser")]));
  assert.equal(gap.basic, "cleanser");
  assert.equal(gap.owned.id, "cleanser");
  // A strong wash covers the step in use, but is never what fills the gap.
  assert.equal(findGap(at([own("sunscreen", "am")], [own("acne_wash")])).gap.owned, null);
  assert.equal(findGap(at([own("sunscreen", "am"), own("acne_wash")])).gap.basic, "moisturizer");
});

test("without a skin type the gap is named but no kind is suggested", () => {
  const { gap } = findGap(at([own("sunscreen", "am")], [], { skinType: null }));
  assert.equal(gap.basic, "cleanser");
  assert.equal(gap.kind, null);
});

test("close to an event, a cleanser waits and a moisturizer doesn't", () => {
  const event = { name: "your formal", on: "2027-01-28" };
  const { gap, heldFor } = findGap(at([own("sunscreen", "am")], [], { event }));
  assert.equal(gap.basic, "moisturizer");
  assert.equal(heldFor, "cleanser");
  assert.match(holdReason(own("niacinamide"), at(BASICS, [], { event })), /after your formal/);
});

test("a gap waits for the last new product, but moisturizer not for a strong one", () => {
  const fresh = (c) => own(c, "pm", "2027-01-05");
  const afterCleanser = findGap(at([own("sunscreen", "am"), fresh("cleanser")])).gap;
  assert.deepEqual(afterCleanser.wait, { until: "2027-02-16", name: "cleanser" });
  const afterRetinol = findGap(at([own("sunscreen", "am"), own("cleanser"), fresh("retinol")])).gap;
  assert.equal(afterRetinol.basic, "moisturizer");
  assert.equal(afterRetinol.wait, null);
});

test("Simple holds extras back, and Standard allows one treatment", () => {
  const standard = { effort: "standard", helps_with: "shine" };
  assert.match(holdReason(own("niacinamide"), at(BASICS)), /Simple/);
  assert.equal(holdReason(own("niacinamide"), at(BASICS, [], { settings: standard })), null);
  assert.match(
    holdReason(own("retinol"), at([...BASICS, own("niacinamide")], [], { settings: standard })),
    /One treatment at a time/,
  );
});

test("the shelf holds back spares and anything harsh on sensitive skin", () => {
  assert.match(holdReason(own("cleanser"), at(BASICS)), /runs out/);
  assert.equal(holdReason(own("moisturizer_spf"), at([own("cleanser"), own("moisturizer")])), null);
  const extra = { settings: { effort: "extra", helps_with: null }, isSensitive: true };
  for (const c of ["retinol", "scrub", "niacinamide"]) {
    assert.match(holdReason(own(c), at(BASICS, [], extra)), /sensitive/);
  }
  assert.equal(holdReason(own("prescription"), at(BASICS, [], extra)), null);
});

test("the longest answer is past the longest wait of any kind", () => {
  assert.ok(USED_FOR.find((u) => u.value === "long").daysAgo > 12 * 7);
});
