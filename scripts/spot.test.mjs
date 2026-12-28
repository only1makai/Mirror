// Spot check's promises, checked against made-up rows. No network, no keys.
import test from "node:test";
import assert from "node:assert/strict";
import {
  adviceFor,
  afterAnswer,
  firstAsk,
  isSpotDue,
  lookOf,
  startedLately,
} from "../src/lib/spot.ts";

const row = (id, shown_for, more = {}) => ({
  id,
  shown_for,
  part: "tonight",
  part_order: 10,
  verdict: "works",
  skip_if_sensitive: false,
  not_with: [],
  ...more,
});
const ROWS = [
  row("fever", ["fever"], { verdict: "doctor" }),
  row("spreading", ["spreading"], { verdict: "doctor", part_order: 20 }),
  row("near_eye", ["near_eye"], { verdict: "doctor", part_order: 30 }),
  row("not_healing", ["not_healing"], { verdict: "doctor", part_order: 40 }),
  row("cloth", ["deep"], { part_order: 20 }),
  row("derm", ["deep"], { verdict: "doctor" }),
  row("gel", ["red_bump"], { skip_if_sensitive: true, not_with: ["retinol"] }),
  row("leave", ["red_bump"], { part: "instead" }),
  row("patch", ["white_tip"]),
  row("next", ["red_bump", "white_tip", "deep"], { part: "next" }),
  row("mark", ["red_bump", "white_tip", "deep"], { part: "mark" }),
];
const ME = { isSensitive: false, inUse: [] };
const ids = (rows) => rows.map((r) => r.id);
const SIGNS = ["fever", "spreading", "near_eye", "not_healing"];
const BOOL = [true, false];

test("every set of answers: signs go to a doctor, deep or painful to a dermatologist", () => {
  let seen = 0;
  for (let mask = 0; mask < 16; mask++) {
    const signs = SIGNS.filter((_, i) => mask & (1 << i));
    for (const whiteTip of BOOL)
      for (const deep of BOOL)
        for (const hurts of BOOL) {
          seen++;
          const look = lookOf({ signs, whiteTip, deep, hurts });
          if (signs.length > 0) {
            assert.equal(look, null);
            const a = adviceFor(ROWS, signs, ME);
            assert.deepEqual(ids(a.tonight), signs);
            assert.ok(a.tonight.every((r) => r.verdict === "doctor"));
            assert.deepEqual(a.after, []);
          } else if (deep || hurts) {
            assert.equal(look, "deep");
            assert.deepEqual(ids(adviceFor(ROWS, look, ME).tonight), ["derm", "cloth"]);
          } else {
            assert.equal(look, whiteTip ? "white_tip" : "red_bump");
            assert.equal(adviceFor(ROWS, look, ME).tonight.length, 1);
          }
        }
  }
  assert.equal(seen, 128);
});

test("no answer until the questions are answered, and never before the warning signs", () => {
  const none = { signs: null, whiteTip: null, deep: null, hurts: null };
  assert.equal(lookOf(none), null);
  assert.equal(lookOf({ ...none, deep: true, hurts: true }), null);
  assert.equal(lookOf({ ...none, signs: [], whiteTip: true, deep: false }), null);
  assert.equal(lookOf({ ...none, signs: [], hurts: true }), "deep");
});

test("a missing doctor row gives no answer, not a home tip on its own", () => {
  const without = (id) => ROWS.filter((r) => r.id !== id);
  assert.equal(adviceFor(without("derm"), "deep", ME), null);
  assert.equal(adviceFor(without("fever"), ["fever", "near_eye"], ME), null);
  assert.equal(adviceFor(without("patch"), "white_tip", ME), null);
  assert.equal(adviceFor(ROWS, [], ME), null);
});

test("the acne gel gives way to sensitive skin or a treatment already in use", () => {
  assert.deepEqual(ids(adviceFor(ROWS, "red_bump", ME).tonight), ["gel"]);
  const sensitive = adviceFor(ROWS, "red_bump", { ...ME, isSensitive: true });
  assert.deepEqual(ids(sensitive.tonight), ["leave"]);
  const using = adviceFor(ROWS, "red_bump", {
    ...ME,
    inUse: [
      { name: "Typed in", category: null },
      { name: "Night serum", category: "retinol" },
    ],
  });
  assert.deepEqual(ids(using.tonight), ["leave"]);
  assert.match(using.swapped, /Night serum/);
  assert.deepEqual(ids(using.after), ["mark", "next"]);
});

test("lists what was new on the skin in the last six weeks", () => {
  const item = (id, counted_from, product = null) => ({ id, counted_from, product });
  const skin = { area: "skin", is_habit: false };
  assert.deepEqual(
    ids(
      startedLately(
        [
          item("edge", "2026-11-16", skin),
          item("old", "2026-11-15", skin),
          item("typed", "2026-12-20"),
          item("hair", "2026-12-20", { area: "hair", is_habit: false }),
          item("cloth", "2026-12-20", { area: null, is_habit: true }),
          item("later", "2026-12-29", skin),
        ],
        "2026-12-28",
      ),
    ),
    ["edge", "typed"],
  );
});

test("asks after a week, once more at four weeks, then stops", () => {
  const red = { look: "red_bump", seen_on: "2026-12-01" };
  assert.equal(firstAsk(red.seen_on), "2026-12-08");
  assert.equal(isSpotDue({ ask_on: "2026-12-08", outcome: null }, "2026-12-07"), false);
  assert.equal(isSpotDue({ ask_on: "2026-12-08", outcome: null }, "2026-12-08"), true);
  assert.equal(isSpotDue({ ask_on: "2026-12-08", outcome: "gone" }, "2026-12-09"), false);
  assert.deepEqual(afterAnswer(red, "still_there", "2026-12-08"), { ask_on: "2026-12-29" });
  assert.deepEqual(afterAnswer(red, "still_there", "2026-12-29"), { outcome: "still_there" });
  assert.deepEqual(afterAnswer(red, "worse", "2026-12-08"), { outcome: "worse" });
  // A deep one was already sent to a dermatologist, so it isn't told to wait.
  assert.deepEqual(
    afterAnswer({ ...red, look: "deep" }, "still_there", "2026-12-08"),
    { outcome: "still_there" },
  );
});
