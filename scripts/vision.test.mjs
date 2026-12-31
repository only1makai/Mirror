// What the photo reading may ask Claude for, and what it may pass on to the
// form. No network, no keys, made-up vocabulary.
import test from "node:test";
import assert from "node:assert/strict";
import { buildReadingSchema } from "../src/lib/vision/schema.ts";
import { validateSuggestion } from "../src/lib/vision/validate.ts";

const options = (...ids) => ids.map((id) => ({ id, label: id }));
const vocab = {
  faceShapes: options("oval", "round"),
  skinTypes: options("dry", "oily"),
  hairTypes: options("straight", "curly"),
  dimorphismTraits: options("brow", "jaw"),
  conditions: options("acne", "eczema"),
};
const schema = buildReadingSchema(vocab);

// Every object inside the schema, so a rule can't be broken somewhere deep.
function* nodes(value) {
  if (value === null || typeof value !== "object") return;
  if (!Array.isArray(value)) yield value;
  for (const child of Object.values(value)) yield* nodes(child);
}
const all = [...nodes(schema)];
const propertyNames = all.flatMap((n) =>
  n.properties ? Object.keys(n.properties) : [],
);

test("no field uses a type array, which the API refuses", () => {
  for (const n of all) assert.ok(!Array.isArray(n.type), JSON.stringify(n));
});

test("a field that can be empty is anyOf a value or null, never a null in the enum", () => {
  for (const n of all) if (n.enum) assert.ok(!n.enum.includes(null));
  for (const [field, ids] of [
    ["face_shape_primary_id", ["oval", "round"]],
    ["face_shape_secondary_id", ["oval", "round"]],
    ["skin_type_id", ["dry", "oily"]],
    ["hair_type_id", ["straight", "curly"]],
    ["hair_thickness", ["fine", "medium", "thick"]],
  ]) {
    assert.deepEqual(schema.properties[field].anyOf, [
      { type: "string", enum: ids },
      { type: "null" },
    ]);
  }
});

test("every object lists all its fields as required and allows no others", () => {
  for (const n of all) {
    if (n.type !== "object") continue;
    assert.equal(n.additionalProperties, false);
    assert.deepEqual([...n.required].sort(), Object.keys(n.properties).sort());
  }
});

test("Claude is never asked for millimetres, teeth or a score", () => {
  assert.ok(propertyNames.length > 0);
  for (const name of propertyNames) {
    assert.doesNotMatch(
      name,
      /_mm$|teeth|score|rating|percentile|confidence|rank|index/,
    );
  }
});

test("an id outside the vocabulary becomes null and a known one is kept", () => {
  const s = validateSuggestion(
    { face_shape_primary_id: "hexagon", skin_type_id: "dry", hair_type_id: 3 },
    vocab,
  );
  assert.equal(s.face_shape_primary_id, null);
  assert.equal(s.skin_type_id, "dry");
  assert.equal(s.hair_type_id, null);
});

test("a second face shape needs a different first one", () => {
  const second = (primary, secondary) =>
    validateSuggestion(
      { face_shape_primary_id: primary, face_shape_secondary_id: secondary },
      vocab,
    ).face_shape_secondary_id;
  assert.equal(second("oval", "round"), "round");
  assert.equal(second("oval", "oval"), null);
  assert.equal(second("hexagon", "round"), null);
});

test("millimetres sent anyway are dropped", () => {
  const m = validateSuggestion(
    { face_shape_measurements: { jaw_width_mm: 120, jaw_angle: "square" } },
    vocab,
  ).face_shape_measurements;
  assert.equal(m.jaw_width_mm, null);
  assert.equal(m.jaw_angle, null);
});

test("unknown and repeated findings are dropped, first one kept", () => {
  const s = validateSuggestion(
    {
      condition_findings: [
        { condition_id: "acne", notes: " chin " },
        { condition_id: "acne", notes: "again" },
        { condition_id: "made_up", notes: null },
      ],
      dimorphism_findings: [
        { trait_id: "jaw", classification: "mixed_or_neutral" },
        { trait_id: "jaw", classification: "masculine_typical" },
        { trait_id: "brow", classification: "7/10" },
      ],
    },
    vocab,
  );
  assert.deepEqual(s.condition_findings, [
    { condition_id: "acne", notes: "chin" },
  ]);
  assert.deepEqual(s.dimorphism_findings, [
    { trait_id: "jaw", classification: "mixed_or_neutral" },
  ]);
});

test("an empty or broken answer gives an empty form, not a crash", () => {
  for (const raw of [null, undefined, "text", {}, { condition_findings: 4 }]) {
    const s = validateSuggestion(raw, vocab);
    assert.equal(s.face_shape_primary_id, null);
    assert.deepEqual(s.condition_findings, []);
  }
});

test("hair thickness is one of three words, or nothing", () => {
  const thickness = (hair_thickness) =>
    validateSuggestion({ hair_thickness }, vocab).hair_thickness;
  assert.equal(thickness("thick"), "thick");
  for (const v of ["very thick", 3, null, undefined]) {
    assert.equal(thickness(v), null);
  }
});
