// The hair card's promises, checked against made-up cuts. No network, no keys.
//
// Usage: node --test scripts/hair-picks.test.mjs   (Node 22.18 or later)
import test from "node:test";
import assert from "node:assert/strict";
import { barberNotes, pickCuts } from "../src/lib/hair/pick.ts";

const cut = (id, more = {}) => ({
  id,
  display_name: id,
  hair_types: ["straight"],
  thicknesses: ["thick"],
  styling_minutes: 2,
  features: [],
  hair_reason: `${id} hair reason`,
  reason_about: "hair_type",
  upkeep: "",
  say_this: "",
  avoid: `${id} avoid`,
  watch_for: `${id} watch`,
  is_offered: true,
  ...more,
});
const had = (haircut_id, verdict, cut_on = "2026-01-01") => ({
  haircut_id,
  verdict,
  cut_on,
  created_at: cut_on,
});
const me = {
  hairType: "straight",
  thickness: "thick",
  stylingMinutes: 5,
  cowlicks: [],
  likes: [],
  nevers: [],
  faceShapes: [],
};
const ADVICE = [
  { face_shape_id: "round", cowlick: null, effect: "helps", feature: "height", advice: "height helps" },
  { face_shape_id: "round", cowlick: null, effect: "avoid", feature: "fringe", advice: "no fringe" },
  { face_shape_id: "oblong", cowlick: null, effect: "helps", feature: "fringe", advice: "fringe helps" },
  { face_shape_id: null, cowlick: "front", effect: "avoid", feature: "fringe", advice: "cowlick splits it" },
  { face_shape_id: null, cowlick: "front", effect: "tell_barber", feature: null, advice: "check the front" },
];
const CUTS = [
  cut("a"),
  cut("b"),
  cut("c"),
  cut("d_height", { features: ["height"] }),
  cut("e_fringe", { features: ["fringe"] }),
  cut("curly_only", { hair_types: ["curly"] }),
  cut("fine_only", { thicknesses: ["fine"] }),
  cut("slow", { styling_minutes: 10 }),
  cut("off", { is_offered: false }),
];
const pick = (answers = {}, history = [], cuts = CUTS) =>
  pickCuts(cuts, ADVICE, { ...me, ...answers }, history);
const ids = (picks) => picks.map((p) => p.cut.id);

test("same answers give the same three picks, whatever order the rows come in", () => {
  assert.deepEqual(ids(pick()), ["a", "b", "c"]);
  assert.deepEqual(ids(pick({}, [], [...CUTS].reverse())), ["a", "b", "c"]);
});

test("rules out what the hair, the time or a never can't allow", () => {
  const only = CUTS.filter((c) =>
    ["curly_only", "fine_only", "slow", "off"].includes(c.id),
  );
  assert.deepEqual(ids(pick({}, [], only)), []);
  assert.ok(!ids(pick({ faceShapes: ["round"], nevers: ["height"] })).includes("d_height"));
});

test("a face shape moves cuts and is only the reason when it did the moving", () => {
  const picks = pick({ faceShapes: ["round"] });
  assert.deepEqual(ids(picks), ["d_height", "a", "b"]);
  assert.equal(picks[0].reason, "height helps");
  assert.deepEqual(picks[0].about, { faceShape: "round" });
  assert.equal(picks[1].reason, "a hair reason");
});

test("between two shapes, a cut one of them argues against isn't moved up", () => {
  assert.deepEqual(ids(pick({ faceShapes: ["round", "oblong"] })), ["d_height", "a", "b"]);
});

test("a like beats a face shape, and a cowlick beats a like", () => {
  assert.equal(ids(pick({ faceShapes: ["round"], likes: ["fringe"] }))[0], "e_fringe");
  assert.ok(!ids(pick({ cowlicks: ["front"], likes: ["fringe"] })).includes("e_fringe"));
});

test("a kept cut goes first, even against the hair and face rules", () => {
  const picks = pick({ faceShapes: ["round"] }, [had("curly_only", "keep")]);
  assert.equal(picks[0].cut.id, "curly_only");
  assert.equal(picks[0].basis, "Worked on you");
});

test("not again removes a cut, and the latest verdict is the one that counts", () => {
  assert.deepEqual(ids(pick({}, [had("a", "not_again")])), ["b", "c", "d_height"]);
  const changedMind = [had("a", "keep", "2026-01-01"), had("a", "not_again", "2026-05-01")];
  assert.ok(!ids(pick({}, changedMind)).includes("a"));
  assert.ok(!ids(pick({}, changedMind.reverse())).includes("a"));
});

test("the barber card never warns against something the cut has", () => {
  const answers = { ...me, faceShapes: ["round"], cowlicks: ["front"] };
  const fringe = CUTS.find((c) => c.id === "e_fringe");
  assert.deepEqual(barberNotes(fringe, CUTS, ADVICE, answers, []), {
    avoid: ["e_fringe avoid"],
    watchFor: ["e_fringe watch", "check the front"],
  });
  assert.ok(barberNotes(CUTS[0], CUTS, ADVICE, answers, []).avoid.includes("no fringe"));
});
