// Free scanner used when no Gemini key is set: a local model names the dish, USDA gives its nutrition.
import { identifyFood } from "./foodModel.js";
import { barcodeNutrition, searchNutrition } from "./foodService.js";
import { ApiError } from "./portraitService.js";

const DATA_URL_RE = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/i;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
// The model always names some dish, even for a selfie. Non-food photos score about 10%, real food 35% and up.
const MIN_CONFIDENCE = 25;

/** Same shape as the Gemini scanner's answer, plus per100g so the portion can be adjusted. */
function toResult(nutrition, dish, extra = {}) {
  const grams = nutrition.servingGrams;
  const scale = (n) => Math.round(((n * grams) / 100) * 10) / 10;
  const { calories, protein, carbs, fat } = nutrition.per100g;
  const total = { kcal: Math.round(scale(calories)), protein: scale(protein), carbs: scale(carbs), fat: scale(fat) };
  const name = dish.slice(0, 80);
  return {
    isFood: true,
    dish: name,
    items: [{ name: name.slice(0, 40), emoji: "🍽️", x: 50, y: 50, ...total }],
    total,
    per100g: nutrition.per100g,
    grams,
    source: nutrition.source,
    ...extra,
  };
}

export async function scanFoodLocal(image, { usdaApiKey }) {
  const match = DATA_URL_RE.exec(String(image ?? ""));
  if (!match) throw new ApiError(400, "Send a JPEG, PNG or WebP photo.");
  if (Math.floor((match[2].length * 3) / 4) > MAX_IMAGE_BYTES) throw new ApiError(413, "That photo is too large. Try a smaller one.");

  const guesses = await identifyFood(Buffer.from(match[2], "base64"), match[1].toLowerCase());
  const best = guesses[0];
  if (best.confidence < MIN_CONFIDENCE) return { isFood: false };

  const nutrition = await searchNutrition(best.name, usdaApiKey);
  if (!nutrition) throw new ApiError(404, `Looks like "${best.name}", but no nutrition data was found. Search by name instead.`);
  return toResult(nutrition, best.name, { confidence: best.confidence, guesses: guesses.slice(1).map((g) => g.name) });
}

export async function findByName(query, { usdaApiKey }) {
  const q = String(query ?? "").trim();
  if (q.length < 2 || q.length > 80) throw new ApiError(400, "Enter a food name.");
  const nutrition = await searchNutrition(q, usdaApiKey);
  if (!nutrition) throw new ApiError(404, `No nutrition data found for "${q}".`);
  return toResult(nutrition, q);
}

export async function findByBarcode(code) {
  if (!/^\d{8,14}$/.test(code)) throw new ApiError(400, "A barcode is 8 to 14 digits.");
  const nutrition = await barcodeNutrition(code);
  if (!nutrition) throw new ApiError(404, "This barcode isn't in Open Food Facts.");
  return toResult(nutrition, nutrition.name);
}
