import test from "node:test";
import assert from "node:assert/strict";
import { computeStreak, DEFAULT_CONFIG, sanitizeConfig } from "../services/dashboardConfig.js";

test("default dashboard content passes validation unchanged", () => {
  assert.deepEqual(sanitizeConfig(DEFAULT_CONFIG), DEFAULT_CONFIG);
});

test("sanitizeConfig rejects bad values and drops unknown fields", () => {
  assert.throws(() => sanitizeConfig({ ...DEFAULT_CONFIG, steps: { ...DEFAULT_CONFIG.steps, goal: 0 } }), /Step goal/);
  assert.throws(() => sanitizeConfig({ ...DEFAULT_CONFIG, meals: [{ ...DEFAULT_CONFIG.meals[0], imageUrl: "javascript:alert(1)" }] }), /Image URL/);
  assert.equal("evil" in sanitizeConfig({ ...DEFAULT_CONFIG, evil: 1 }), false);
});

test("computeStreak counts consecutive days and tolerates an empty today", () => {
  assert.equal(computeStreak(["2026-03-01", "2026-02-28", "2026-02-27"], "2026-03-01"), 3);
  assert.equal(computeStreak(["2026-02-28"], "2026-03-01"), 1);
  assert.equal(computeStreak(["2026-02-26"], "2026-03-01"), 0);
});
