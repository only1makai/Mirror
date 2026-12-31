// Every cut in the seed file has a drawing, front and side.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DRAWINGS } from "../src/lib/hair/drawings.ts";

const sql = readFileSync(
  new URL("../supabase/migrations/0006_haircuts.sql", import.meta.url),
  "utf8",
);
const seed = sql.slice(
  sql.indexOf("insert into public.reference_haircuts"),
  sql.indexOf("on conflict"),
);
const cuts = [...seed.matchAll(/^\s*'([a-z_]+)', '/gm)].map((m) => m[1]);

test("the cuts and the drawings are the same list", () => {
  assert.equal(cuts.length, 23);
  assert.deepEqual(Object.keys(DRAWINGS).sort(), cuts.sort());
});

test("every view has hair in it and no broken path", () => {
  for (const [id, drawing] of Object.entries(DRAWINGS)) {
    for (const view of Object.values(drawing)) {
      const shapes = [...view.behind, ...view.sides, ...view.over];
      assert.ok(shapes.length > 0, id);
      for (const d of [...shapes.map((s) => s.d), ...view.lines]) {
        assert.doesNotMatch(d, /NaN|undefined|Infinity/, id);
      }
    }
  }
});
