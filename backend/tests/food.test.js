import test from "node:test";
import assert from "node:assert/strict";
import { parseFoodResult, scanFood } from "../services/foodScanService.js";
import { ApiError } from "../services/portraitService.js";

const PHOTO = "data:image/jpeg;base64," + Buffer.from("fake").toString("base64");
const reply = (obj) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: typeof obj === "string" ? obj : JSON.stringify(obj) }] } }] }) });

test("parseFoodResult sums totals itself and clamps the model's numbers", () => {
  const r = parseFoodResult(JSON.stringify({ isFood: true, dish: "Plate", healthScore: 250, items: [
    { name: "Chicken", emoji: "🍗", x: 20, y: 150, kcal: 330, protein: 40, carbs: 0, fat: 15 },
    { name: "Broccoli", x: 50, y: 50, kcal: 42, protein: 3, carbs: 8, fat: 0.5 },
    { name: "", kcal: 99 },
  ], total: { kcal: 999999 } }));
  assert.equal(r.isFood, true);
  assert.equal(r.items.length, 2);
  assert.equal(r.total.kcal, 372);
  assert.equal(r.healthScore, 100);
  assert.equal(r.items[0].y, 92);
});

test("parseFoodResult handles code fences, non-food and garbage", () => {
  assert.equal(parseFoodResult('```json\n{"isFood": false}\n```').isFood, false);
  assert.equal(parseFoodResult(JSON.stringify({ isFood: true, items: [] })).isFood, false);
  assert.throws(() => parseFoodResult("sorry I can't"), (e) => e instanceof ApiError && e.status === 502);
});

test("scanFood validates the photo and key, and calls Gemini with the image", async () => {
  await assert.rejects(() => scanFood("http://x/y.jpg", { apiKey: "k" }), (e) => e.status === 400);
  await assert.rejects(() => scanFood(PHOTO, { apiKey: "" }), (e) => e.status === 503);
  let seen;
  const out = await scanFood(PHOTO, { apiKey: "k", model: "m", fetchImpl: async (url, init) => { seen = { url, init }; return reply({ isFood: true, items: [{ name: "Apple", kcal: 95 }] }); } });
  assert.match(seen.url, /models\/m:generateContent$/);
  assert.equal(JSON.parse(seen.init.body).contents[0].parts[1].inlineData.mimeType, "image/jpeg");
  assert.equal(out.total.kcal, 95);
  await assert.rejects(() => scanFood(PHOTO, { apiKey: "k", fetchImpl: async () => ({ ok: false, status: 429 }) }), (e) => e.status === 429);
});
