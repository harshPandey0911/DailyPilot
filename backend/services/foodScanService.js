import { ApiError } from "./portraitService.js";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const DATA_URL_RE = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 30_000;

export const FOOD_PROMPT = `You are a careful nutrition assistant. Look at the photo.
If it does not show food or a drink, answer {"isFood": false}.
Otherwise estimate the portion that is visible and answer ONLY this JSON:
{"isFood": true, "dish": "short dish name", "healthScore": 0-100,
 "items": [{"name": "item", "emoji": "one emoji", "x": 0-100, "y": 0-100, "kcal": number, "protein": grams, "carbs": grams, "fat": grams}]}
Rules: at most 8 items; x and y are the item's centre as a percent of image width and height;
kcal/protein/carbs/fat are for the visible portion of that item; healthScore is how balanced and healthy the meal is.`;

const num = (v, max) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n * 10) / 10)) : 0;
};

/** Turns the model's text into a safe, validated result. Totals are summed here, never trusted from the model. */
export function parseFoodResult(text) {
  let raw;
  try {
    raw = JSON.parse(String(text).replace(/^```(?:json)?\s*|\s*```$/g, "").trim());
  } catch {
    throw new ApiError(502, "The scanner returned an unreadable answer. Please try again.");
  }
  if (!raw || raw.isFood === false || !Array.isArray(raw.items)) return { isFood: false };

  const items = raw.items.slice(0, 8).map((it) => ({
    name: String(it?.name ?? "").trim().slice(0, 40),
    emoji: String(it?.emoji ?? "").trim().slice(0, 4),
    x: Math.min(92, Math.max(8, num(it?.x ?? 50, 100))),
    y: Math.min(92, Math.max(8, num(it?.y ?? 50, 100))),
    kcal: num(it?.kcal, 3000),
    protein: num(it?.protein, 300),
    carbs: num(it?.carbs, 500),
    fat: num(it?.fat, 300),
  })).filter((it) => it.name);
  if (!items.length) return { isFood: false };

  const sum = (k) => Math.round(items.reduce((s, it) => s + it[k], 0) * 10) / 10;
  return {
    isFood: true,
    dish: String(raw.dish ?? "").trim().slice(0, 80) || items[0].name,
    healthScore: Math.round(num(raw.healthScore, 100)),
    items,
    total: { kcal: Math.round(sum("kcal")), protein: sum("protein"), carbs: sum("carbs"), fat: sum("fat") },
  };
}

export async function scanFood(image, { apiKey, model = "gemini-2.5-flash", fetchImpl = fetch } = {}) {
  const match = DATA_URL_RE.exec(String(image ?? ""));
  if (!match) throw new ApiError(400, "Send a JPEG, PNG or WebP photo.");
  if (Math.floor((match[2].length * 3) / 4) > MAX_IMAGE_BYTES) throw new ApiError(413, "That photo is too large. Try a smaller one.");
  if (!apiKey) throw new ApiError(503, "The food scanner isn't set up on this server yet.");

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res;
  try {
    res = await fetchImpl(`${ENDPOINT}/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      signal: ctrl.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: FOOD_PROMPT }, { inlineData: { mimeType: match[1].toLowerCase().replace("jpg", "jpeg"), data: match[2] } }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
      }),
    });
  } catch {
    throw new ApiError(504, "The scanner took too long. Please try again.");
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 429) throw new ApiError(429, "The scanner is busy. Try again in a minute.");
  if (!res.ok) throw new ApiError(502, "The scanner could not read this photo. Please try again.");

  const body = await res.json().catch(() => ({}));
  const text = (body?.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
  if (!text) throw new ApiError(502, "The scanner returned nothing. Please try again.");
  return parseFoodResult(text);
}
