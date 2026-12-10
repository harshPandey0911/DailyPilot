// Nutrition lookup (USDA FoodData Central, Open Food Facts).
const USDA_URL = "https://api.nal.usda.gov/fdc/v1/foods/search";
const OFF_URL = "https://world.openfoodfacts.org/api/v2/product";

const fail = (status, message) => Object.assign(new Error(message), { status });
const round = (n) => Math.round((Number(n) || 0) * 10) / 10;

async function request(url, options, service) {
  try {
    return await fetch(url, { ...options, signal: AbortSignal.timeout(30000) });
  } catch {
    throw fail(502, `Couldn't reach ${service}. Please try again.`);
  }
}

/**
 * USDA's top hit is often a niche variant ("Dessert pizza" for "pizza"), so prefer an exact name,
 * then the generic "NFS" (not further specified) entry, then one that starts with the searched word.
 */
function bestMatch(foods, query) {
  const q = query.toLowerCase();
  const words = q.split(/\s+/);
  const name = (f) => f.description.toLowerCase();
  const hasAll = (f) => words.every((w) => name(f).includes(w));
  return (
    foods.find((f) => name(f) === q) ||
    foods.find((f) => hasAll(f) && /\bnfs\b/.test(name(f))) ||
    foods.find((f) => name(f).startsWith(`${q},`)) ||
    foods.find((f) => hasAll(f) && words.some((w) => name(f).startsWith(w))) ||
    foods[0]
  );
}

// Plain names whose USDA search results are all niche variants.
const ALIASES = { pizza: "pizza cheese from restaurant or fast food medium crust" };

/** Nutrition per 100 g for a food name, or null if USDA has no match. */
export async function searchNutrition(input, apiKey) {
  const query = ALIASES[input.toLowerCase()] || input;
  // Survey foods are prepared dishes; the other two cover raw ingredients.
  for (const dataType of [["Survey (FNDDS)"], ["Foundation", "SR Legacy"]]) {
    const res = await request(`${USDA_URL}?api_key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, dataType, pageSize: 25 }),
    }, "USDA");
    if (res.status === 429) throw fail(429, "USDA limit reached. Add your own free USDA_API_KEY in backend/.env.");
    if (!res.ok) throw fail(502, `Nutrition lookup failed (USDA ${res.status}).`);

    const food = bestMatch((await res.json()).foods || [], query);
    if (!food) continue;
    const value = (...ids) => {
      for (const id of ids) {
        const n = food.foodNutrients?.find((x) => x.nutrientId === id);
        if (n) return round(n.value);
      }
      return 0;
    };
    const measures = food.foodMeasures || [];
    const typical = measures.find((m) => m.disseminationText === "Quantity not specified") || measures[0];
    return {
      name: food.description,
      source: "USDA FoodData Central",
      servingGrams: Math.round(typical?.gramWeight || 100),
      per100g: {
        calories: value(1008, 2047, 2048),
        protein: value(1003),
        carbs: value(1005),
        fat: value(1004),
      },
    };
  }
  return null;
}

/** Nutrition per 100 g for a packaged product, or null if the barcode is unknown. */
export async function barcodeNutrition(code) {
  const res = await request(`${OFF_URL}/${code}.json?fields=product_name,nutriments,serving_quantity`, {
    headers: { "User-Agent": "food-app/0.1" },
  }, "Open Food Facts");
  if (res.status === 404) return null;
  if (!res.ok) throw fail(502, `Barcode lookup failed (Open Food Facts ${res.status}).`);

  const { product } = await res.json();
  const n = product?.nutriments;
  if (!n || n["energy-kcal_100g"] === undefined) return null;
  return {
    name: product.product_name || `Product ${code}`,
    source: "Open Food Facts",
    servingGrams: Math.round(Number(product.serving_quantity) || 100),
    per100g: {
      calories: round(n["energy-kcal_100g"]),
      protein: round(n.proteins_100g),
      carbs: round(n.carbohydrates_100g),
      fat: round(n.fat_100g),
    },
  };
}
