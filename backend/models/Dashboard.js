import mongoose from "mongoose";

// Content is validated by services/dashboardConfig.js before it is stored.
const configSchema = new mongoose.Schema(
  { key: { type: String, unique: true, required: true }, data: { type: mongoose.Schema.Types.Mixed, required: true } },
  { timestamps: true, minimize: false }
);

const logSchema = new mongoose.Schema(
  {
    clientId: { type: String, required: true },
    date: { type: String, required: true }, // YYYY-MM-DD in the user's local time
    walks: [{ _id: false, hour: Number, steps: Number, minutes: Number }],
    waterMl: { type: Number, default: 0 },
    sleepMinutes: { type: Number, default: 0 },
    addedMeals: [{ _id: false, id: String, label: String, title: String, kcal: Number, protein: Number, carbs: Number, fat: Number, time: String, source: String }],
    activities: [{ _id: false, type: { type: String }, startedAt: Number, minutes: Number, distanceM: Number, steps: Number, kcal: Number, route: { type: [[Number]], default: [] } }],
    consumed: [String],
    workoutDone: { type: Boolean, default: false },
    workoutMinutes: { type: Number, default: 0 },
    workoutKcal: { type: Number, default: 0 },
  },
  { timestamps: true }
);
logSchema.index({ clientId: 1, date: 1 }, { unique: true });

export const DashboardConfig = mongoose.model("DashboardConfig", configSchema);
export const DailyLog = mongoose.model("DailyLog", logSchema);
