/** Default dashboard content + validation for everything the admin can edit. */
export const DEFAULT_CONFIG = {
  heroBadge: "Daily intake",
  heroTitle: "Your Weekly Progress",
  subtitle: "Stay consistent with your daily pilot goals.",
  sections: { steps: true, calories: true, hydration: true, sleep: true, weekly: true, workout: true, meals: true, tip: true },
  steps: { goal: 8000, strideM: 0.7, kcalPerStep: 0.05 },
  calories: { goalKcal: 600 },
  hydration: { goalMl: 2000, stepMl: 250 },
  sleep: { goalHours: 8 },
  nutrition: { goalKcal: 2000 },
  activity: { kcalPerKm: { walk: 55, run: 75, cycle: 28 } },
  announcements: [], // shown at the top of every user's Notifications page
  meals: [
    { id: "oats", label: "Breakfast", time: "08:30", title: "Berry Oat Bowl", description: "Slow-release energy", kcal: 456, protein: 18, carbs: 62, fat: 12, imageUrl: "", recipe: "" },
    { id: "toast", label: "Breakfast", time: "08:30", title: "Egg & Avocado Toast", description: "Protein-rich start", kcal: 512, protein: 24, carbs: 38, fat: 28, imageUrl: "", recipe: "" },
    { id: "lunch", label: "Lunch time", time: "13:30", title: "High-Protein Grilled Paneer Bowl", description: "Nutrient-dense recovery bowl", kcal: 480, protein: 32, carbs: 42, fat: 14, imageUrl: "", recipe: "Grill paneer, then serve over brown rice with fresh greens and a lemon dressing." },
    { id: "snack", label: "Snack", time: "17:00", title: "Greek Yogurt, Berries & Almonds", description: "Light protein snack", kcal: 210, protein: 14, carbs: 18, fat: 9, imageUrl: "", recipe: "" },
  ],
  workouts: [{ id: "upper", day: -1, title: "Full Body Workout", minutes: 20, kcal: 180, intensity: "Beginner", imageUrl: "", imageUrlFemale: "", imageUrlMale: "", exercises: ["Warm-up: 3 min", "Lunges: 3 x 12", "Squats: 3 x 15", "Push-ups: 3 x 10", "Plank: 3 x 30 sec", "Cool-down stretch: 2 min"] }],
  quotes: ["Drink enough water and stay active throughout the day."], // shown as the daily health tip
};

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

function num(value, label, min, max) {
  const n = Number(value);
  if (value === "" || value === null || !Number.isFinite(n) || n < min || n > max) {
    throw new ValidationError(`${label} must be between ${min} and ${max}.`);
  }
  return n;
}

function text(value, label, max, required = true) {
  const s = typeof value === "string" ? value.trim() : "";
  if (required && !s) throw new ValidationError(`${label} is required.`);
  if (s.length > max) throw new ValidationError(`${label} is too long (max ${max}).`);
  return s;
}

function list(value, label, max) {
  if (!Array.isArray(value) || value.length > max) throw new ValidationError(`${label} must be a list of up to ${max} items.`);
  return value;
}

function imageUrl(value) {
  const s = text(value, "Image URL", 500, false);
  if (s && !/^https?:\/\//i.test(s)) throw new ValidationError("Image URL must start with http:// or https://");
  return s;
}

function uniqueIds(items, label) {
  if (new Set(items.map((i) => i.id)).size !== items.length) throw new ValidationError(`${label} ids must be unique.`);
  return items;
}

/** Returns a clean copy containing only known fields, or throws ValidationError. */
export function sanitizeConfig(input) {
  const c = input ?? {};
  const sections = Object.fromEntries(Object.keys(DEFAULT_CONFIG.sections).map((k) => [k, c.sections?.[k] !== false]));
  const meals = list(c.meals, "Meals", 12).map((m, i) => {
    const at = `Meal ${i + 1}`;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(m?.time ?? "")) throw new ValidationError(`${at}: time must be HH:MM.`);
    return {
      id: text(m.id, `${at} id`, 40),
      label: text(m.label, `${at} label`, 40),
      time: m.time,
      title: text(m.title, `${at} title`, 100),
      description: text(m.description, `${at} description`, 200, false),
      kcal: num(m.kcal, `${at} calories`, 0, 5000),
      protein: num(m.protein, `${at} protein`, 0, 500),
      carbs: num(m.carbs, `${at} carbs`, 0, 800),
      fat: num(m.fat, `${at} fat`, 0, 400),
      imageUrl: imageUrl(m.imageUrl),
      recipe: text(m.recipe, `${at} recipe`, 2000, false),
    };
  });
  const workouts = list(c.workouts, "Workouts", 14).map((w, i) => {
    const at = `Workout ${i + 1}`;
    return {
      id: text(w?.id, `${at} id`, 40),
      day: num(w.day, `${at} day`, -1, 6),
      title: text(w.title, `${at} title`, 100),
      minutes: num(w.minutes, `${at} minutes`, 1, 600),
      kcal: num(w.kcal, `${at} calories`, 0, 5000),
      intensity: text(w.intensity, `${at} intensity`, 20),
      imageUrl: imageUrl(w.imageUrl),
      imageUrlFemale: imageUrl(w.imageUrlFemale),
      imageUrlMale: imageUrl(w.imageUrlMale),
      exercises: list(w.exercises ?? [], `${at} exercises`, 20).map((x) => text(x, `${at} exercise`, 100, false)).filter(Boolean),
    };
  });

  return {
    heroBadge: text(c.heroBadge ?? DEFAULT_CONFIG.heroBadge, "Card badge", 40, false),
    heroTitle: text(c.heroTitle ?? DEFAULT_CONFIG.heroTitle, "Card title", 60),
    subtitle: text(c.subtitle, "Subtitle", 200, false),
    sections,
    steps: {
      goal: num(c.steps?.goal, "Step goal", 500, 100000),
      strideM: num(c.steps?.strideM, "Stride (metres)", 0.3, 1.5),
      kcalPerStep: num(c.steps?.kcalPerStep, "Calories per step", 0.01, 0.2),
    },
    calories: { goalKcal: num(c.calories?.goalKcal, "Calories burned goal", 50, 10000) },
    sleep: { goalHours: num(c.sleep?.goalHours, "Sleep goal (hours)", 1, 14) },
    activity: { kcalPerKm: { walk: num(c.activity?.kcalPerKm?.walk, "Walk kcal per km", 1, 500), run: num(c.activity?.kcalPerKm?.run, "Run kcal per km", 1, 500), cycle: num(c.activity?.kcalPerKm?.cycle, "Cycle kcal per km", 1, 500) } },
    nutrition: { goalKcal: num(c.nutrition?.goalKcal, "Nutrition goal (kcal)", 500, 8000) },
    hydration: {
      goalMl: num(c.hydration?.goalMl, "Water goal (ml)", 500, 10000),
      stepMl: num(c.hydration?.stepMl, "Water button (ml)", 50, 1000),
    },
    meals: uniqueIds(meals, "Meal"),
    workouts: uniqueIds(workouts, "Workout"),
    announcements: list(c.announcements ?? [], "Announcements", 10).map((x) => text(x, "Announcement", 200, false)).filter(Boolean),
    quotes: list(c.quotes, "Quotes", 60).map((q) => text(q, "Quote", 240, false)).filter(Boolean),
  };
}

const DAY_MS = 86_400_000;
export const shiftDate = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

export const hasActivity = (log) => Boolean(log && (log.walks?.length || log.waterMl > 0 || log.sleepMinutes > 0 || log.addedMeals?.length || log.activities?.length || log.consumed?.length || log.workoutDone));

/** Consecutive active days ending today (or yesterday, so the streak isn't lost before today's first log). */
export function computeStreak(activeDates, today) {
  const set = new Set(activeDates);
  let day = set.has(today) ? today : shiftDate(today, -1);
  let streak = 0;
  while (set.has(day)) {
    streak += 1;
    day = shiftDate(day, -1);
  }
  return streak;
}
