// The weekly pick's promises, checked with made-up cards. No network, no keys.
// The real cards are rows in 0016.
//
// Usage: node --import ./scripts/test-alias.mjs --test scripts/one-thing.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { oneThing } from "../src/lib/one-thing.ts";
import { tipFor } from "../src/lib/tip-cards.ts";
import { addDays } from "../src/lib/day.ts";

const TODAY = "2027-01-10";
const kind = (category, more) => ({
  category,
  area: "skin",
  judge_after_weeks: 6,
  never_wait: false,
  is_habit: false,
  ok_before_event: false,
  ...more,
});
const SUNSCREEN = kind("sunscreen", { never_wait: true, ok_before_event: true });
const card = (id, offer_when, week_order, more) => ({
  id,
  offer_when,
  week_order,
  covered_by: [],
  product: null,
  is_daily: true,
  ...more,
});
const CARDS = [
  card("shave", "always", 120),
  card("cold_cloth", "event_week", 5),
  card("sunscreen", "missing", 10, { product: SUNSCREEN, covered_by: ["tinted"] }),
  card("same_time", "few_check_ins", 20),
  card("cleanser", "missing", 30, { product: kind("cleanser") }),
  card("serum", "treatment", 50, { product: kind("serum"), covered_by: ["acne_gel"] }),
  card("sleep", "always", 80),
  card("gum", null, null),
];
const using = (category, days, more) => ({
  id: category,
  product_name: category,
  schedule: "am",
  counted_from: addDays(TODAY, -days),
  product: kind(category, more),
});
const BASICS = [using("sunscreen", 100, { never_wait: true }), using("cleanser", 100)];
const SERUM_STEP = {
  id: "serum",
  area: "skin",
  skin_type_id: "oily",
  hair_type_id: null,
  product_category: "serum",
  shown_at: "standard",
  helps_with: "shine",
  skip_if_sensitive: true,
};
const event = (days) => ({
  kind: "formal",
  name: null,
  target_on: addDays(TODAY, days),
});
const run = (more) =>
  oneThing({
    sessionId: "now",
    scannedOn: addDays(TODAY, -1),
    today: TODAY,
    cards: CARDS,
    answers: [],
    items: BASICS,
    settings: { effort: "simple", helps_with: null },
    skinTypeId: "oily",
    isSensitive: false,
    treatments: [SERUM_STEP],
    goal: null,
    checkInDays: 7,
    worseDays: 0,
    ...more,
  });
const id = (more) => run(more).card?.id ?? run(more).state;
const said = (card_id, answer, session_id = "now") => ({ card_id, answer, session_id });

test("a missing basic comes first, sunscreen before anything else", () => {
  assert.equal(id({ items: [] }), "sunscreen");
  assert.equal(id({ items: [BASICS[0]] }), "cleanser");
  assert.equal(id({ items: [using("tinted", 100), BASICS[1]] }), "sleep");
});

test("nothing new is suggested while something is still being judged", () => {
  const items = [BASICS[0], using("cream", 20)];
  assert.equal(id({ items }), "sleep");
  // Sunscreen is the exception.
  assert.equal(id({ items: [using("cream", 20)] }), "sunscreen");
});

test("nothing new for skin after a rough week or close to an event", () => {
  const items = [BASICS[0]];
  assert.equal(id({ items, worseDays: 2 }), "cleanser");
  assert.equal(id({ items, worseDays: 3 }), "sleep");
  assert.equal(id({ items, goal: event(27) }), "sleep");
  assert.equal(id({ items, goal: event(28) }), "cleanser");
});

test("a treatment only for what they asked for, and never on sensitive skin", () => {
  const settings = { effort: "standard", helps_with: "shine" };
  assert.equal(id({ settings }), "serum");
  assert.equal(id({ settings: { ...settings, effort: "simple" } }), "sleep");
  assert.equal(id({ settings: { ...settings, helps_with: "dryness" } }), "sleep");
  assert.equal(id({ settings, isSensitive: true }), "sleep");
  assert.equal(id({ settings, skinTypeId: null }), "sleep");
  assert.equal(id({ settings, items: [...BASICS, using("acne_gel", 200)] }), "sleep");
});

test("a product started since the scan is the one thing", () => {
  const items = [...BASICS, using("cream", 0)];
  assert.deepEqual(run({ items }), { state: "started", name: "cream" });
  const cloth = using("cloth", 0);
  cloth.product = { category: "cloth", is_habit: true };
  assert.equal(id({ items: [...BASICS, cloth] }), "sleep");
});

test("an answered card isn't offered again, and running out is fine", () => {
  assert.equal(id({ answers: [said("sleep", "passed")] }), "shave");
  assert.equal(id({ answers: [said("sleep", "taken", "last")] }), "shave");
  const taken = run({ answers: [said("sleep", "taken")] });
  assert.equal(taken.state, "taken");
  assert.equal(taken.card.id, "sleep");
  assert.equal(
    id({ answers: [said("sleep", "passed"), said("shave", "taken", "last")] }),
    "none",
  );
});

test("few check-ins only counts once a routine is a week old", () => {
  assert.equal(id({ checkInDays: 3 }), "same_time");
  assert.equal(id({ checkInDays: 4 }), "sleep");
  assert.equal(id({ checkInDays: 0, items: [using("sunscreen", 3)] }), "sleep");
});

test("the last week before an event gets the quick fix, and only then", () => {
  assert.equal(id({ goal: event(7) }), "cold_cloth");
  assert.equal(id({ goal: event(0) }), "cold_cloth");
  assert.equal(id({ goal: event(8) }), "sleep");
  assert.equal(id({ goal: event(-1) }), "sleep");
});

test("a new product says whether it can be judged before the event", () => {
  const items = [BASICS[0]];
  assert.match(run({ items, goal: event(60) }).note, /Feb 21, in time for your formal/);
  assert.match(run({ items, goal: event(30) }).note, /Feb 21, which is after your formal/);
  assert.equal(run({ items }).note, null);
});

test("the link to add a product goes once it's added", () => {
  const answers = [said("cleanser", "taken")];
  assert.equal(run({ answers, items: [BASICS[0]] }).toAdd, true);
  assert.equal(run({ answers }).toAdd, false);
});

test("today's tip is steady and never repeats the week's card", () => {
  const tip = tipFor(CARDS, TODAY);
  assert.equal(tipFor(CARDS, TODAY), tip);
  assert.notEqual(tipFor(CARDS, TODAY, tip.id), tip);
  assert.equal(tipFor([], TODAY), null);
});
