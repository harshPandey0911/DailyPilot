// Auth API client: POST /api/auth/signup and /api/auth/login, both answer { token, user }.
const BASE = import.meta.env.VITE_API_URL ?? "";

async function post(path, body) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Can't reach the server. Please try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Something went wrong. Please try again.");
  return data;
}

export async function authed(path, method = "GET", body) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("dp_token") ?? ""}` },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Please try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    const err = new Error(data?.message || "Something went wrong. Please try again.");
    err.status = res.status;
    throw err;
  }
  return data;
}

export const isLoggedIn = () => Boolean(localStorage.getItem("dp_token"));
export const getMe = () => authed("/api/auth/me");
export const updateMe = async (changes) => {
  const data = await authed("/api/auth/me", "PUT", changes);
  localStorage.setItem("dp_name", data.user.name);
  return data;
};
export const changePassword = (currentPassword, newPassword) => authed("/api/auth/password", "POST", { currentPassword, newPassword });
export function logout() {
  ["dp_token", "dp_name", "dp_gender", "dp_client_id", "dp_workout_session"].forEach((k) => localStorage.removeItem(k));
}

/** Keeps the session and points the dashboard at this account's data. */
function startSession({ token, user }) {
  localStorage.setItem("dp_token", token);
  localStorage.setItem("dp_name", user.name);
  if (user.gender) localStorage.setItem("dp_gender", user.gender);
  if (user.clientId) localStorage.setItem("dp_client_id", user.clientId);
}

/** Returns { needsProfile: true, profile } for a new person, otherwise logs them in. */
export async function googleSignIn(credential) {
  const data = await post("/api/auth/google", { credential });
  if (!data.needsProfile) startSession(data);
  return data;
}

export async function login(credentials) {
  const data = await post("/api/auth/login", credentials);
  startSession(data);
  return data;
}
export async function signup(details) {
  const data = await post("/api/auth/signup", details);
  startSession(data);
  return data;
}

// Admin-configured "measure your height" app link. Falls back to VITE_HEIGHT_APP_URL.
// Backend (assumed): GET /api/settings/height-helper → { url }
export async function getHeightHelperUrl() {
  let url = import.meta.env.VITE_HEIGHT_APP_URL || null;
  try {
    const res = await fetch(`${BASE}/api/settings/height-helper`);
    if (res.ok) url = (await res.json()).url || url;
  } catch { /* use fallback */ }
  try {
    const parsed = new URL(url);
    return ["http:", "https:"].includes(parsed.protocol) ? parsed.href : null; // never render javascript: links
  } catch {
    return null;
  }
}
