// Which Your look picks reach the routine. No network, no keys.
//
// Usage: node --import ./scripts/test-alias.mjs --test scripts/look-picks.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { inPlay, needsStyling } from "../src/lib/look/picks.ts";

test("the routine follows the newest pick", () => {
  const worn = { id: "new", verdict: null };
  assert.equal(inPlay([worn, { id: "old", verdict: "keep" }]), worn);
  assert.equal(inPlay([]), null);
});

test("a pick marked for a change stays, and one marked not again goes", () => {
  assert.ok(inPlay([{ verdict: "change" }]));
  assert.ok(inPlay([{ verdict: "keep" }]));
  // It doesn't fall back to an older cut the user no longer has.
  assert.equal(inPlay([{ verdict: "not_again" }, { verdict: "keep" }]), null);
});

test("only a cut that takes styling brings styling steps", () => {
  assert.equal(needsStyling({ styling_minutes: 2 }), false);
  assert.equal(needsStyling({ styling_minutes: 5 }), true);
});
