import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { currentFaceShapes } from "../src/lib/hair/face-shape.ts";
import { SHAPES, decide } from "../src/lib/shape/decide.ts";
import {
  applyMoves,
  findMarks,
  moveBetween,
  problemWith,
  proportionsOf,
} from "../src/lib/shape/measure.ts";
import { inWords } from "../src/lib/shape/words.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// A made-up face, 100 across the cheekbones, turned and moved as asked.
function face({ length, forehead, jaw, scale = 1, turn = 0 }) {
  const at = (x, y) => ({
    x: 500 + scale * (x * Math.cos(turn) - y * Math.sin(turn)),
    y: 400 + scale * (x * Math.sin(turn) + y * Math.cos(turn)),
  });
  return {
    hairline: at(0, -50 * length),
    chin: at(0, 50 * length),
    cheekLeft: at(-50, 0),
    cheekRight: at(50, 0),
    templeLeft: at(-50 * forehead, -40),
    templeRight: at(50 * forehead, -40),
    jawLeft: at(-50 * jaw, 45),
    jawRight: at(50 * jaw, 45),
  };
}
const typical = { length: 1.4, forehead: 0.98, jaw: 0.8 };
const shapeOf = (p, jaw = null) => decide([face({ ...typical, ...p })], {}, jaw).shapes;

test("each shape is reachable, and a typical face is oval", () => {
  assert.deepEqual(shapeOf({}), { first: "oval", second: null });
  assert.equal(shapeOf({ length: 1.6 }).first, "oblong");
  assert.equal(shapeOf({ length: 1.2 }, "curve").first, "round");
  assert.equal(shapeOf({ length: 1.2 }, "corner").first, "square");
  assert.equal(shapeOf({ forehead: 1, jaw: 0.68 }).first, "heart");
  assert.equal(shapeOf({ forehead: 0.88, jaw: 0.71 }).first, "diamond");
});

test("round or square is asked, never guessed", () => {
  const d = decide([face({ ...typical, length: 1.2 })], {}, null);
  assert.equal(d.asksJaw, true);
  assert.equal(d.shapes, null);
});

test("a face near a cut-off gets both shapes", () => {
  assert.deepEqual(shapeOf({ length: 1.48 }), { first: "oval", second: "oblong" });
  assert.deepEqual(shapeOf({ length: 1.5 }), { first: "oblong", second: "oval" });
});

test("one odd photo out of five doesn't change the answer", () => {
  const photos = [1.4, 1.41, 1.39, 1.4, 1.7].map((length) => face({ ...typical, length }));
  const d = decide(photos, {}, null);
  assert.equal(d.shapes.first, "oval");
  assert.equal(d.agreed, 4);
});

test("size and tilt don't change the proportions", () => {
  const p = proportionsOf(face({ ...typical, scale: 3, turn: 0.3 }));
  for (const k of ["length", "forehead", "jaw"]) {
    assert.ok(Math.abs(p[k] - typical[k]) < 1e-9);
  }
});

test("a dot moved on one photo moves the same way on a tilted, larger one", () => {
  const a = face(typical);
  const to = { x: a.hairline.x + 3, y: a.hairline.y - 10 };
  const moves = { hairline: moveBetween(a, a.hairline, to) };
  const moved = applyMoves(a, moves).hairline;
  assert.ok(Math.hypot(moved.x - to.x, moved.y - to.y) < 1e-9);
  const b = applyMoves(face({ ...typical, scale: 2, turn: 0.4 }), moves);
  assert.ok(
    Math.abs(proportionsOf(b).length - proportionsOf(applyMoves(a, moves)).length) < 1e-9,
  );
});

test("the hairline starts above the top of the face mesh", () => {
  const mesh = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }));
  mesh[10] = { x: 0, y: 100 };
  mesh[152] = { x: 0, y: 200 };
  assert.ok(findMarks(mesh).hairline.y < 100);
});

test("frames that would measure wrong are turned down", () => {
  const good = { mesh: [], turn: 0, nod: 0, smile: 0, mouthOpen: 0, aside: 0, distance: 150 };
  assert.equal(problemWith(good), null);
  assert.equal(problemWith({ ...good, distance: 45 }), "close");
  assert.equal(problemWith({ ...good, turn: -10 }), "turned");
  assert.equal(problemWith({ ...good, nod: 20 }), "nodding");
  assert.equal(problemWith({ ...good, smile: 0.6 }), "smiling");
  assert.equal(problemWith({ ...good, mouthOpen: 0.4 }), "mouth");
  assert.equal(problemWith({ ...good, aside: 0.4 }), "aside");
});

test("proportions are plain, rounded to the nearest half", () => {
  assert.deepEqual(
    inWords({ length: 1.412, forehead: 0.957, jaw: 0.79 }).map((p) => p.value),
    ["10", "14", "9.5", "8"],
  );
});

test("the shapes are the ones in the reference table", () => {
  const sql = read("supabase/migrations/0002_reference.sql");
  const rows = sql.slice(
    sql.indexOf("insert into public.reference_face_shapes"),
    sql.indexOf("on conflict (id)"),
  );
  const ids = [...rows.matchAll(/^\(\n  '(\w+)',/gm)].map((m) => m[1]);
  assert.deepEqual(ids.sort(), [...SHAPES].sort());
});

test("the user's latest word on their shape wins, and a suggestion never does", () => {
  const card = { face_shape_id: "square", face_shape_set_at: "2026-02-01T00:00:00Z" };
  const scan = {
    saved_at: "2026-03-01T00:00:00Z",
    face_shape_primary_id: "oval",
    face_shape_secondary_id: "round",
  };
  const reading = (source, created_at) => ({
    created_at,
    face_shape_primary_id: "heart",
    face_shape_secondary_id: null,
    face_shape_source: source,
  });
  assert.deepEqual(currentFaceShapes(null, null, null), []);
  assert.deepEqual(currentFaceShapes(card, null, scan), ["oval", "round"]);
  assert.deepEqual(
    currentFaceShapes({ ...card, face_shape_set_at: "2026-04-01T00:00:00Z" }, null, scan),
    ["square"],
  );
  assert.deepEqual(
    currentFaceShapes(null, reading("model", "2026-05-01T00:00:00Z"), scan),
    ["oval", "round"],
  );
  assert.deepEqual(
    currentFaceShapes(null, reading("manual", "2026-05-01T00:00:00Z"), scan),
    ["heart"],
  );
  assert.deepEqual(currentFaceShapes(null, reading("model", "2026-05-01T00:00:00Z"), null), [
    "heart",
  ]);
  // "Not sure" on the hair card is an answer too.
  assert.deepEqual(
    currentFaceShapes(
      { face_shape_id: null, face_shape_set_at: "2026-06-01T00:00:00Z" },
      reading("model", "2026-07-01T00:00:00Z"),
      scan,
    ),
    [],
  );
});

test("the face finder is the pinned version, and contacts no one", () => {
  const { version } = JSON.parse(read("node_modules/@mediapipe/tasks-vision/package.json"));
  assert.equal(
    JSON.parse(read("package.json")).dependencies["@mediapipe/tasks-vision"],
    version,
  );
  assert.ok(read("src/lib/shape/engine.ts").includes(`"/face/${version}"`));
  // From 1.x, this file holds the address it reports usage to.
  const code = read("node_modules/@mediapipe/tasks-vision/vision_bundle.mjs");
  assert.doesNotMatch(code, /https:\/\/[\w.-]*google|sendBeacon/);
});
