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

async function loadConfig() {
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

async function dashboardFor({ clientId, date }) {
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
    const walks = weekLogs.find((l) => l.date === day)?.walks ?? [];
    return { date: day, steps: walks.reduce((s, w) => s + w.steps, 0), minutes: walks.reduce((s, w) => s + w.minutes, 0) };
  });
  return {
    config,
    log: { walks: log?.walks ?? [], waterMl: log?.waterMl ?? 0, sleepMinutes: log?.sleepMinutes ?? 0, consumed: log?.consumed ?? [], workoutDone: log?.workoutDone ?? false },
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

export const setSleep = handle((req, res) => updateLog(req, res, { $set: { sleepMinutes: int(req.body?.minutes, "Sleep", 0, 1440) } }));

export const setWorkout = handle((req, res) => updateLog(req, res, { $set: { workoutDone: req.body?.done !== false } }));

export const getAdminConfig = handle(async (_req, res) => res.json(await loadConfig()));

export const saveAdminConfig = handle(async (req, res) => {
  const data = sanitizeConfig(req.body);
  await DashboardConfig.updateOne({ key: "default" }, { $set: { data } }, { upsert: true });
  res.json(data);
});
