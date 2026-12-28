import test from "node:test";
import assert from "node:assert/strict";
import { contentSecurityPolicy } from "../src/lib/csp.ts";

const policy = (dev) =>
  Object.fromEntries(
    contentSecurityPolicy("abc", "https://project.supabase.co/", dev)
      .split("; ")
      .map((d) => [d.split(" ")[0], d.split(" ").slice(1)]),
  );

test("scripts run only with this page's nonce", () => {
  const scripts = policy(false)["script-src"];
  assert.ok(scripts.includes("'nonce-abc'"));
  assert.ok(!scripts.includes("'unsafe-inline'"));
  assert.ok(!scripts.includes("'unsafe-eval'"));
});

test("a page can send data to Mirror and its Supabase project, nowhere else", () => {
  const p = policy(false);
  assert.deepEqual(p["connect-src"], ["'self'", "https://project.supabase.co"]);
  assert.deepEqual(p["img-src"], ["'self'", "blob:", "https://project.supabase.co"]);
  assert.deepEqual(p["form-action"], ["'self'"]);
  assert.deepEqual(p["default-src"], ["'none'"]);
});

test("no other site can put Mirror in a frame", () => {
  assert.deepEqual(policy(false)["frame-ancestors"], ["'none'"]);
});
