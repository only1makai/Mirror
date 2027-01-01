// The goal plan's promises, checked with made-up dates. No network, no keys.
//
// Usage: node --import ./scripts/test-alias.mjs --test scripts/goal.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  dateProblem,
  keptCutId,
  planFor,
  suggestedDate,
  timeLeft,
  tooCloseToStart,
} from "../src/lib/goal.ts";
import { addDays } from "../src/lib/day.ts";

const TODAY = "2027-01-10";
const inDays = (n) => addDays(TODAY, n);
const stages = (n) => planFor(inDays(n), TODAY).map((s) => s.id);

test("the plan starts where the time left puts you", () => {
  assert.deepEqual(stages(84), ["routine", "basics", "nothing_new", "last_week"]);
  assert.deepEqual(stages(83), ["basics", "nothing_new", "last_week"]);
  assert.deepEqual(stages(28), ["basics", "nothing_new", "last_week"]);
  assert.deepEqual(stages(27), ["nothing_new", "last_week"]);
  assert.deepEqual(stages(8), ["nothing_new", "last_week"]);
  assert.deepEqual(stages(7), ["last_week"]);
  assert.deepEqual(stages(0), ["last_week"]);
  assert.deepEqual(stages(-1), []);
});

test("stages run from today to the event with no gap or overlap", () => {
  for (const n of [0, 5, 7, 8, 20, 27, 28, 60, 83, 84, 85, 300]) {
    const plan = planFor(inDays(n), TODAY);
    assert.equal(plan[0].from, TODAY);
    assert.equal(plan.at(-1).to, inDays(n));
    for (let i = 1; i < plan.length; i++) {
      assert.equal(plan[i].from, addDays(plan[i - 1].to, 1));
    }
  }
});

test("every step names whose advice it is", () => {
  for (const s of planFor(inDays(200), TODAY).flatMap((s) => s.steps)) {
    assert.ok(s.basis);
  }
});

test("the puffy face step is only in the last week", () => {
  const where = planFor(inDays(200), TODAY)
    .filter((s) => s.steps.some((x) => x.text.includes("puffy")))
    .map((s) => s.id);
  assert.deepEqual(where, ["last_week"]);
});

test("a kept haircut is named in the last weeks", () => {
  const last = planFor(inDays(20), TODAY, "Crew cut");
  assert.ok(last.every((s) => s.steps.some((x) => x.text.includes("Crew cut"))));
});

test("a kept cut stops counting once the user goes off it", () => {
  const c = (haircut_id, verdict) => ({ haircut_id, verdict });
  assert.equal(keptCutId([c("a", null), c("b", "keep")]), "b");
  assert.equal(keptCutId([c("a", "not_again"), c("a", "keep"), c("b", "keep")]), "b");
  assert.equal(keptCutId([c("a", null), c("a", "keep")]), "a");
  assert.equal(keptCutId([]), null);
});

test("new products are flagged close to the event, and sunscreen never is", () => {
  const p = (more) => ({
    area: "skin",
    never_wait: false,
    ok_before_event: false,
    ...more,
  });
  const close = (product, n) => tooCloseToStart(product, TODAY, inDays(n));
  assert.equal(close(p(), 28), false);
  assert.equal(close(p(), 27), true);
  assert.equal(close(null, 27), true);
  assert.equal(close(p({ ok_before_event: true }), 27), false);
  assert.equal(close(p({ ok_before_event: true }), 7), true);
  assert.equal(close(p({ area: "hair" }), 27), false);
  assert.equal(close(p({ area: "hair" }), 7), true);
  assert.equal(close(p({ never_wait: true }), 0), false);
  // In use since well before, so it isn't new.
  assert.equal(tooCloseToStart(p(), inDays(-60), inDays(3)), false);
});

test("suggested dates are always ahead, and only where there is a usual time", () => {
  assert.equal(suggestedDate("spring_break", "2027-03-19"), "2027-03-20");
  assert.equal(suggestedDate("spring_break", "2027-03-20"), "2028-03-20");
  assert.equal(suggestedDate("summer", "2026-12-28"), "2027-06-15");
  assert.equal(suggestedDate("formal", TODAY), null);
});

test("dates that can't be planned for are refused", () => {
  assert.equal(dateProblem(TODAY, TODAY), null);
  assert.equal(dateProblem(inDays(730), TODAY), null);
  for (const bad of ["", "soon", "2027-13-40", "2027-02-30", inDays(-1), inDays(731)]) {
    assert.ok(dateProblem(bad, TODAY), bad);
  }
});

test("time left reads as days up close and whole weeks further out", () => {
  assert.deepEqual(
    [0, 1, 13, 14, 69, 70].map((n) => timeLeft(inDays(n), TODAY)),
    ["Today", "Tomorrow", "13 days to go", "2 weeks to go", "9 weeks to go", "10 weeks to go"],
  );
});
