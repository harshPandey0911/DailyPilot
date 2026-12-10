import { ValidationError } from "./dashboardConfig.js";

const PHOTO_RE = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
export const MAX_PHOTO_BYTES = 350 * 1024;

export function cleanText(value, label, max, required = false) {
  const s = typeof value === "string" ? value.trim() : "";
  if (required && !s) throw new ValidationError(`${label} can't be empty.`);
  if (s.length > max) throw new ValidationError(`${label} is too long (max ${max} characters).`);
  return s;
}

/** Returns the data URL if it is a small image, "" if none, otherwise throws. */
export function cleanPhoto(value) {
  if (value == null || value === "") return "";
  const m = typeof value === "string" ? PHOTO_RE.exec(value) : null;
  if (!m) throw new ValidationError("The photo must be a JPEG, PNG or WebP image.");
  if (Math.floor((m[1].length * 3) / 4) > MAX_PHOTO_BYTES) throw new ValidationError("That photo is too large. Try a smaller one.");
  return value;
}

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** Stats are copied from the user's saved activity, never from what the client sends. */
export const statsFromActivity = (a) => ({
  type: a.type, distanceM: num(a.distanceM), minutes: num(a.minutes), steps: num(a.steps), kcal: num(a.kcal),
  route: Array.isArray(a.route) ? a.route.slice(0, 300) : [],
});
export const statsFromWorkout = (title, log) => ({ title, minutes: num(log.workoutMinutes), kcal: num(log.workoutKcal) });

/** Shapes a stored post for the app. `people` maps user id -> { name, username, gender }. */
export function serializePost(post, people, meId) {
  const author = people.get(String(post.userId)) ?? { name: "Deleted user", username: "", gender: "" };
  return {
    id: String(post._id),
    user: { id: String(post.userId), ...author },
    kind: post.kind,
    text: post.text,
    photo: post.photo,
    stats: post.stats,
    createdAt: post.createdAt,
    likes: post.likes.length,
    liked: post.likes.some((u) => String(u) === String(meId)),
    comments: post.commentCount,
    mine: String(post.userId) === String(meId),
  };
}
