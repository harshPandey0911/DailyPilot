const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const on = (config, k) => config.sections[k] !== false;

/**
 * Notifications are worked out from the user's day and the admin's settings (nothing is stored).
 * Announcements come first, then things to do, then good news.
 */
export function buildReminders({ config, log, steps, glasses, goalGlasses, workout, streak, isToday, now = new Date() }) {
  const list = [];
  (config.announcements ?? []).forEach((text, i) => list.push({ id: `a${i}`, kind: "announcement", title: "From DailyPilot", text }));
  if (!isToday) return list;

  const hour = now.getHours();
  const minutes = hour * 60 + now.getMinutes();

  if (on(config, "meals")) {
    config.meals.filter((m) => toMin(m.time) <= minutes && !log.consumed.includes(m.id)).forEach((m) =>
      list.push({ id: `meal-${m.id}`, kind: "meal", title: `Time for ${m.label}`, text: `${m.title} · ${m.kcal} kcal (planned for ${m.time})`, action: { type: "meal", label: "Mark eaten", mealId: m.id } }));
  }
  const expected = goalGlasses * Math.min(1, Math.max(0, (hour - 8) / 12));
  if (on(config, "hydration") && glasses + 1 < expected) {
    list.push({ id: "water", kind: "water", title: "Drink some water", text: `You've had ${glasses} of ${goalGlasses} glasses. A glass now keeps you on track.`, action: { type: "water", label: "+1 glass" } });
  }
  if (on(config, "workout") && workout && hour >= 17 && !log.workoutDone) {
    list.push({ id: "workout", kind: "workout", title: "Today's workout is waiting", text: `${workout.title} · ${workout.minutes} min`, action: { type: "workout", label: "Open workout" } });
  }
  if (on(config, "sleep") && hour >= 9 && !log.sleepMinutes) {
    list.push({ id: "sleep", kind: "sleep", title: "Log last night's sleep", text: `Your goal is ${config.sleep.goalHours} hours.`, action: { type: "sleep", label: "Log sleep" } });
  }
  if (on(config, "steps") && steps >= config.steps.goal) {
    list.push({ id: "steps", kind: "good", title: "Step goal reached", text: `${steps.toLocaleString()} steps today. Nice work!` });
  }
  if (streak >= 3) list.push({ id: "streak", kind: "good", title: `${streak} day streak`, text: "You've been active every day. Keep it going!" });
  return list;
}
