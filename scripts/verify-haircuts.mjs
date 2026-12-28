// Checks the haircut rules after someone edits them: for every hair type,
// thickness and styling time, how many cuts does the hair card have to offer?
// Runs the app's own rules (src/lib/hair/pick.ts) over the live tables.
//
// Usage: node scripts/verify-haircuts.mjs   (Node 22.18 or later)
//
// Reads .env.local and only ever reads: it uses the anon key, because the
// reference_* tables are world-readable and nothing else is needed.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import {
  PICK_COUNT,
  STYLING_MINUTES,
  THICKNESSES,
  pickCuts,
} from "../src/lib/hair/pick.ts";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => [
      l.slice(0, l.indexOf("=")).trim(),
      l.slice(l.indexOf("=") + 1).trim(),
    ]),
);

const sb = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

async function rows(table) {
  const { data, error } = await sb.from(table).select("*").order("id");
  if (error) {
    console.log(`FAIL ${table}: ${error.message}`);
    process.exit(1);
  }
  console.log(`ok   ${table}: ${data.length} rows`);
  return data;
}

const cuts = await rows("reference_haircuts");
const advice = await rows("reference_haircut_advice");
const hairTypes = await rows("reference_hair_types");
const faceShapes = await rows("reference_face_shapes");

let short = 0;
for (const { id: hairType } of hairTypes) {
  for (const thickness of THICKNESSES) {
    for (const stylingMinutes of STYLING_MINUTES) {
      // Face shape only reorders, but run every one so a bad row shows up.
      for (const faceShape of [null, ...faceShapes.map((f) => f.id)]) {
        const picks = pickCuts(
          cuts,
          advice,
          {
            hairType,
            thickness,
            stylingMinutes,
            cowlicks: [],
            likes: [],
            nevers: [],
            faceShapes: faceShape ? [faceShape] : [],
          },
          [],
        );
        if (picks.length < PICK_COUNT) {
          short++;
          console.log(
            `FAIL ${hairType}, ${thickness}, ${stylingMinutes} minutes, ${faceShape ?? "not sure"}: ${picks.length} cuts`,
          );
        } else if (!faceShape) {
          console.log(
            `ok   ${hairType}, ${thickness}, ${stylingMinutes} minutes: ${picks.map((p) => p.cut.display_name).join(" / ")}`,
          );
        }
      }
    }
  }
}

if (short > 0) {
  console.log(`\n${short} sets of answers get fewer than ${PICK_COUNT} cuts.`);
  process.exit(1);
}
console.log(`\nEvery set of answers gets ${PICK_COUNT} cuts.`);
