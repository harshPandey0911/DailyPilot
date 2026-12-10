import { isDbConnected } from "../../config/db.js";
import { DailyLog, DashboardConfig } from "../../models/Dashboard.js";
import {
  computeStreak, DEFAULT_CONFIG, hasActivity, sanitizeConfig, shiftDate, ValidationError,
} from "../../services/dashboardConfig.js";

/** Express 4 does not catch rejected promises; this also guards against a missing database. */
export const handle = (fn) => async (req, res, next) => {
  try {
    if (!isDbConnected()) return res.status(503).json({ message: "Database is not connected." });
    return await fn(req, res);
  } catch (err) {
    return next(err);
  }
};

export async function loadConfig() {
  const doc = await DashboardConfig.findOne({ key: "default" }).lean();
  // defaults first, so content saved before a new field existed still has it
  return { ...DEFAULT_CONFIG, ...doc?.data, sections: { ...DEFAULT_CONFIG.sections, ...doc?.data?.sections } };
}

function identify(req) {
  const clientId = String(req.headers["x-client-id"] || "");
  const date = String(req.body?.date ?? req.query.date ?? "");
  if (!/^[A-Za-z0-9-]{8,64}$/.test(clientId)) throw new ValidationError("Missing client id.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw new ValidationError("Invalid date.");
  return { clientId, date };
}

export async function dashboardFor({ clientId, date }) {
  const monday = shiftDate(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));
  const [config, log, recent, weekLogs] = await Promise.all([
    loadConfig(),
    DailyLog.findOne({ clientId, date }).lean(),
    DailyLog.find({ clientId, date: { $gt: shiftDate(date, -400), $lte: date } }).lean(),
    DailyLog.find({ clientId, date: { $gte: monday, $lte: shiftDate(monday, 6) } }).lean(),
  ]);
  // Monday to Sunday of the selected week
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = shiftDate(monday, i);
    const entry = weekLogs.find((l) => l.date === day);
    const walks = entry?.walks ?? [];
    return { date: day, workoutDone: Boolean(entry?.workoutDone), workoutMinutes: entry?.workoutMinutes ?? 0, workoutKcal: entry?.workoutKcal ?? 0, steps: walks.reduce((s, w) => s + w.steps, 0), minutes: walks.reduce((s, w) => s + w.minutes, 0) };
  });
  return {
    config,
    log: { walks: log?.walks ?? [], waterMl: log?.waterMl ?? 0, sleepMinutes: log?.sleepMinutes ?? 0, addedMeals: log?.addedMeals ?? [], activities: log?.activities ?? [], consumed: log?.consumed ?? [], workoutDone: log?.workoutDone ?? false, workoutMinutes: log?.workoutMinutes ?? 0, workoutKcal: log?.workoutKcal ?? 0 },
    week,
    activeDays: recent.filter(hasActivity).map((l) => l.date),
    streak: computeStreak(recent.filter(hasActivity).map((l) => l.date), date),
  };
}

async function updateLog(req, res, update) {
  const who = identify(req);
  await DailyLog.updateOne(who, update, { upsert: true });
  res.json(await dashboardFor(who));
}

const int = (v, label, min, max) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new ValidationError(`${label} must be between ${min} and ${max}.`);
  return n;
};

export const getDashboard = handle(async (req, res) => res.json(await dashboardFor(identify(req))));

export const addWalk = handle((req, res) => {
  const walk = {
    hour: int(req.body?.hour, "Hour", 0, 23),
    steps: int(req.body?.steps, "Steps", 1, 50000),
    minutes: int(req.body?.minutes, "Minutes", 1, 600),
  };
  return updateLog(req, res, { $push: { walks: { $each: [walk], $slice: -200 } } });
});

export const addWater = handle(async (req, res) => {
  const { hydration } = await loadConfig();
  // the amount comes from the admin setting, not from the client
  return updateLog(req, res, { $inc: { waterMl: hydration.stepMl } });
});

export const setMeal = handle(async (req, res) => {
  const { meals } = await loadConfig();
  const id = String(req.body?.mealId ?? "");
  if (!meals.some((m) => m.id === id)) throw new ValidationError("Unknown meal.");
  return updateLog(req, res, req.body?.consumed === false ? { $pull: { consumed: id } } : { $addToSet: { consumed: id } });
});

const MEAL_LABELS = ["Breakfast", "Lunch", "Snack", "Dinner"];
const amount = (v, label, max) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > max) throw new ValidationError(`${label} must be between 0 and ${max}.`);
  return Math.round(n * 10) / 10;
};

/** Food the user adds themselves (scanned or typed). It counts as eaten straight away. */
export const addFood = handle((req, res) => {
  const b = req.body ?? {};
  if (!MEAL_LABELS.includes(b.label)) throw new ValidationError("Choose Breakfast, Lunch, Snack or Dinner.");
  const title = String(b.title ?? "").trim();
  if (!title || title.length > 100) throw new ValidationError("Enter the food name (up to 100 characters).");
  const meal = {
    id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    label: b.label, title,
    kcal: Math.round(amount(b.kcal, "Calories", 5000)), protein: amount(b.protein, "Protein", 500), carbs: amount(b.carbs, "Carbs", 800), fat: amount(b.fat, "Fat", 400),
    time: /^([01]\d|2[0-3]):[0-5]\d$/.test(b.time ?? "") ? b.time : "00:00",
    source: b.source === "scan" ? "scan" : "manual",
  };
  return updateLog(req, res, { $push: { addedMeals: { $each: [meal], $slice: -40 } } });
});

export const removeFood = handle((req, res) => updateLog(req, res, { $pull: { addedMeals: { id: String(req.body?.id ?? "") } } }));

const ACTIVITY_TYPES = ["walk", "run", "cycle"];

/** A finished walk / run / ride. Steps follow the stride length, calories follow the admin's per-km rate. */
export const addActivity = handle(async (req, res) => {
  const type = String(req.body?.type ?? "");
  if (!ACTIVITY_TYPES.includes(type)) throw new ValidationError("Choose walk, run or cycle.");
  const minutes = int(req.body?.minutes, "Minutes", 1, 1440);
  const distanceM = int(req.body?.distanceM, "Distance", 20, 200000);
  const route = req.body?.route ?? [];
  const okPoint = (p) => Array.isArray(p) && p.length === 2 && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;
  if (!Array.isArray(route) || route.length > 400 || !route.every((p) => okPoint(p) && p.every(Number.isFinite))) throw new ValidationError("Invalid route.");

  const config = await loadConfig();
  const steps = type === "cycle" ? 0 : Math.round(distanceM / config.steps.strideM);
  const activity = {
    type, startedAt: Date.now() - minutes * 60000, minutes, distanceM, steps,
    kcal: Math.round((distanceM / 1000) * config.activity.kcalPerKm[type]),
    route: route.map(([lat, lng]) => [Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5]),
  };
  const push = { activities: { $each: [activity], $slice: -50 } };
  if (steps > 0) push.walks = { $each: [{ hour: new Date().getHours(), steps: Math.min(steps, 50000), minutes }], $slice: -200 };
  return updateLog(req, res, { $push: push });
});

export const setSleep = handle((req, res) => updateLog(req, res, { $set: { sleepMinutes: int(req.body?.minutes, "Sleep", 0, 1440) } }));

/** done:false clears it. done:true saves the minutes actually trained; calories follow the plan's own rate (kcal / minutes). */
export const setWorkout = handle(async (req, res) => {
  const { date } = identify(req);
  if (req.body?.done === false) return updateLog(req, res, { $set: { workoutDone: false, workoutMinutes: 0, workoutKcal: 0 } });
  const { workouts } = await loadConfig();
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const plan = workouts.find((w) => w.day === weekday) ?? workouts.find((w) => w.day === -1);
  if (!plan) throw new ValidationError("No workout is planned for this day.");
  const minutes = req.body?.minutes == null ? plan.minutes : int(req.body.minutes, "Minutes", 1, 600);
  return updateLog(req, res, { $set: { workoutDone: true, workoutMinutes: minutes, workoutKcal: Math.round((plan.kcal * minutes) / plan.minutes) } });
});

export const getAdminConfig = handle(async (_req, res) => res.json(await loadConfig()));

export const saveAdminConfig = handle(async (req, res) => {
  const data = sanitizeConfig(req.body);
  await DashboardConfig.updateOne({ key: "default" }, { $set: { data } }, { upsert: true });
  res.json(data);
});
