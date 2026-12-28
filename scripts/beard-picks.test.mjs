// The facial hair card's promises, checked against made-up styles. No network,
// no keys.
//
// Usage: node --test scripts/beard-picks.test.mjs   (Node 22.18 or later)
import test from "node:test";
import assert from "node:assert/strict";
import { pickBeards } from "../src/lib/look/beard.ts";

const style = (id, more = {}) => ({
  id,
  display_name: id,
  coverages: ["even"],
  weekly_trims: 1,
  features: [],
  reason: `${id} reason`,
  how: "",
  upkeep: "",
  basis: "Barber practice",
  source_url: "https://example.com",
  is_offered: true,
  ...more,
});
const ADVICE = [
  { face_shape_id: "round", effect: "helps", feature: "longer_chin", advice: "chin helps", source_url: "https://example.com/round" },
  { face_shape_id: "oblong", effect: "avoid", feature: "longer_chin", advice: "no long chin", source_url: "https://example.com/oblong" },
];
const STYLES = [
  style("a"),
  style("b"),
  style("c"),
  style("d_chin", { features: ["longer_chin"] }),
  style("e_patchy", { coverages: ["patchy_cheeks"] }),
  style("f_daily", { weekly_trims: 7, features: ["clean_shaven"] }),
  style("g_off", { is_offered: false }),
];
const me = { coverage: "even", weeklyTrims: 1, nevers: [], faceShapes: [] };
const ids = (answers, verdicts = {}, styles = STYLES) =>
  pickBeards(styles, ADVICE, { ...me, ...answers }, new Map(Object.entries(verdicts))).map(
    (p) => p.style.id,
  );

test("same answers give the same picks, whatever order the rows come in", () => {
  assert.deepEqual(ids({}), ["a", "b", "c"]);
  assert.deepEqual(ids({}, {}, [...STYLES].reverse()), ["a", "b", "c"]);
});

test("rules out what growth, time or a never can't allow", () => {
  assert.deepEqual(ids({ coverage: "patchy_cheeks" }), ["e_patchy"]);
  assert.ok(!ids({}).includes("f_daily"));
  assert.deepEqual(
    ids({ coverage: "even", weeklyTrims: 7, nevers: ["clean_shaven"] }, { a: "not_again", b: "not_again" }),
    ["c", "d_chin"],
  );
});

test("a face shape only reorders, and is the reason only when it did the moving", () => {
  const round = pickBeards(STYLES, ADVICE, { ...me, faceShapes: ["round"] }, new Map());
  assert.equal(round[0].style.id, "d_chin");
  assert.equal(round[0].reason, "chin helps");
  assert.equal(round[0].source_url, "https://example.com/round");
  assert.equal(round[1].reason, "a reason");
  assert.deepEqual(ids({ faceShapes: ["oblong"] }, { a: "not_again" }), ["b", "c", "d_chin"]);
});

test("a kept style goes first, even against growth and face shape", () => {
  assert.equal(ids({ faceShapes: ["oblong"] }, { d_chin: "keep" })[0], "d_chin");
  const kept = pickBeards(STYLES, ADVICE, me, new Map([["e_patchy", "keep"]]));
  assert.equal(kept[0].style.id, "e_patchy");
  assert.equal(kept[0].basis, "Worked on you");
});

test("not again removes a style", () => {
  assert.ok(!ids({}, { a: "not_again" }).includes("a"));
});
