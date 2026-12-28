// An unsaved reading is kept in the browser so it isn't paid for twice.
import test from "node:test";
import assert from "node:assert/strict";
import { clearDraft, keepDraft, loadDraft } from "../src/lib/reading-draft.ts";

const items = new Map();
globalThis.localStorage = {
  getItem: (k) => items.get(k) ?? null,
  setItem: (k, v) => items.set(k, v),
  removeItem: (k) => items.delete(k),
};
const draft = {
  sessionId: "a",
  suggestion: { hair_type_id: "wavy" },
  modelVersion: "v1",
};

test("a kept draft comes back for the same photos and version only", () => {
  keepDraft(draft);
  assert.deepEqual(loadDraft("a", "v1"), draft);
  assert.equal(loadDraft("b", "v1"), null);
  assert.equal(loadDraft("a", "v2"), null);
});

test("a cleared or damaged draft is no draft", () => {
  keepDraft(draft);
  clearDraft();
  assert.equal(loadDraft("a", "v1"), null);
  items.set("mirror-reading-draft", "{broken");
  assert.equal(loadDraft("a", "v1"), null);
});

test("blocked storage doesn't break the form", () => {
  const blocked = () => {
    throw new Error("blocked");
  };
  globalThis.localStorage = { getItem: blocked, setItem: blocked, removeItem: blocked };
  keepDraft(draft);
  clearDraft();
  assert.equal(loadDraft("a", "v1"), null);
});
