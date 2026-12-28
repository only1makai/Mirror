// "Is this working?", checked with made-up products and check-ins. No network,
// no keys.
//
// Usage: node --import ./scripts/test-alias.mjs --test scripts/working.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { addDays } from "../src/lib/day.ts";
import {
  alsoChanged,
  askAbout,
  canJudge,
  compareSkin,
  isReady,
  pairAround,
  usage,
  whenFrom,
} from "../src/lib/working.ts";

const START = "2026-06-01";
const on = (n) => addDays(START, n);
const kind = (more) => ({
  area: "skin",
  judge_after_weeks: 6,
  never_wait: false,
  is_habit: false,
  ...more,
});
const item = (id, more) => ({
  id,
  product_name: id,
  schedule: "am",
  counted_from: START,
  ended_at: null,
  verdict: null,
  verdict_on: null,
  product: kind(),
  ...more,
});

test("nothing is asked before a product's date", () => {
  assert.equal(askAbout([item("a")], on(41)), null);
  assert.equal(askAbout([item("a")], on(42)).id, "a");
});

test("quick fixes, sunscreen and ended products are never asked about", () => {
  const habit = item("cloth", { product: { is_habit: true, area: null } });
  const spf = item("spf", { product: kind({ never_wait: true }) });
  assert.equal(canJudge(habit), false);
  assert.equal(canJudge(spf), false);
  const ended = item("a", { ended_at: on(50) });
  assert.equal(askAbout([habit, spf, ended], on(100)), null);
});

test("the one that has waited longest is asked about first", () => {
  const slow = item("slow", { product: kind({ judge_after_weeks: 12 }) });
  const quick = item("quick", { counted_from: on(7) });
  assert.equal(askAbout([slow, quick], on(100)).id, "quick");
});

test("an answer ends the question, and can't tell comes back in four weeks", () => {
  const said = (verdict) => item("a", { verdict, verdict_on: on(50) });
  assert.equal(askAbout([said("working")], on(300)), null);
  assert.equal(askAbout([said("not_working")], on(300)), null);
  assert.equal(askAbout([said("not_sure")], on(77)), null);
  assert.equal(askAbout([said("not_sure")], on(78)).id, "a");
});

test("a product ended early never becomes ready", () => {
  assert.equal(isReady(item("a", { ended_at: on(20) }), on(300)), false);
  assert.equal(isReady(item("a", { ended_at: on(42) }), on(300)), true);
});

const shots = (...days) => days.map((n) => ({ day: on(n) }));

test("the last photos before it started meet the latest ones", () => {
  const p = pairAround(shots(30, -14, 7, -3, 60), START, on(50));
  assert.deepEqual(
    [p.before.day, p.after.day, p.beforeIsLate],
    [on(-3), on(30), false],
  );
});

test("photos from the first day count as before", () => {
  const p = pairAround(shots(-7, 0, 7), START, on(50));
  assert.equal(p.before.day, on(0));
});

test("with no earlier photos the first later ones stand in, and it says so", () => {
  const p = pairAround(shots(5, 12, 40), START, on(50));
  assert.deepEqual([p.before.day, p.after.day], [on(5), on(40)]);
  assert.equal(p.beforeIsLate, true);
});

test("one set of photos is never compared with itself", () => {
  assert.equal(pairAround(shots(5), START, on(50)), null);
  assert.equal(pairAround(shots(-20, -5), START, on(50)), null);
  assert.equal(pairAround([], START, on(50)), null);
});

test("says when a photo was taken in plain words", () => {
  assert.equal(whenFrom(on(0), START), "the day you started");
  assert.equal(whenFrom(on(-1), START), "1 day before you started");
  assert.equal(whenFrom(on(-21), START), "3 weeks before you started");
  assert.equal(whenFrom(on(70), START), "10 weeks in");
});

test("lists other products that came or went in between", () => {
  const others = [
    item("same day window", { counted_from: on(10) }),
    item("old", { counted_from: on(-90) }),
    item("dropped", { counted_from: on(-90), ended_at: on(5) }),
    item("hair", { counted_from: on(10), product: kind({ area: "hair" }) }),
    item("unknown", { counted_from: on(12), product: null }),
    item("spf", { counted_from: on(10), product: kind({ never_wait: true }) }),
    item("later", { counted_from: on(60) }),
  ];
  const a = item("a");
  assert.deepEqual(
    alsoChanged([a, ...others], a, on(-3), on(50)).map(
      (o) => `${o.name} ${o.what}`,
    ),
    ["dropped ended", "same day window started", "unknown started"],
  );
});

const taps = (from, to, skin) => {
  const out = [];
  for (let n = from; n <= to; n++) {
    out.push({ date: on(n), skin_change: skin(n), taken: null });
  }
  return out;
};

test("skin taps are counted four weeks before and the latest four weeks", () => {
  const days = [
    ...taps(-40, -29, () => "better"), // too long before
    ...taps(-28, -1, (n) => (n % 2 ? "same" : "worse")),
    ...taps(0, 32, () => "better"), // before the latest four weeks
    ...taps(33, 60, (n) => (n % 4 ? "same" : "worse")),
  ];
  assert.deepEqual(compareSkin(days, START, on(60)), {
    status: "ready",
    before: { better: 0, same: 14, worse: 14, answered: 28 },
    after: { better: 0, same: 21, worse: 7, answered: 28 },
  });
});

test("nothing shows with under four weeks of taps on either side", () => {
  const same = () => "same";
  const after = taps(0, 60, same);
  const before = taps(-28, -1, same);
  // Three weeks before.
  assert.equal(
    compareSkin([...taps(-21, -1, same), ...after], START, on(60)).status,
    "none_before",
  );
  // Under four weeks since.
  assert.equal(
    compareSkin([...before, ...after], START, on(26)).status,
    "not_yet",
  );
  assert.equal(
    compareSkin([...before, ...after], START, on(27)).status,
    "ready",
  );
  // Four weeks, but only a tap or two in each.
  assert.equal(
    compareSkin([...before, ...taps(33, 60, same).filter((_, i) => i % 4 === 0)], START, on(60))
      .status,
    "not_yet",
  );
  assert.equal(compareSkin([], START, on(60)).status, "none_before");
});

test("days without a skin tap are not counted as same", () => {
  const days = [
    ...taps(-28, -1, () => "same"),
    ...taps(33, 60, (n) => (n % 3 ? "same" : null)),
  ];
  const r = compareSkin(days, START, on(60));
  assert.equal(r.after.answered, 18);
});

test("use is counted only on days the routine was filled in", () => {
  const day = (n, taken) => ({ date: on(n), skin_change: null, taken });
  assert.deepEqual(
    usage(
      [day(-1, true), day(0, true), day(1, false), day(2, null), day(3, true), day(9, true)],
      START,
      on(5),
    ),
    { ticked: 2, filled: 3 },
  );
});
