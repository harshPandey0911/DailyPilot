const BASE = import.meta.env.VITE_API_URL ?? "";
const CLIENT_KEY = "dp_client_id";
const TOKEN_KEY = "dp_admin_token";

// Until user login exists, each browser is identified by a random id.
export function clientId() {
  let id = localStorage.getItem(CLIENT_KEY);
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(CLIENT_KEY, id);
  }
  return id;
}

/** Local (not UTC) YYYY-MM-DD, so "today" follows the user's clock. */
export const toISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const today = () => toISO(new Date());

async function request(path, { method = "GET", body, headers } = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Please try again.");
  }
  const data = await res.json().catch(() => null); // null = not JSON (e.g. an HTML page)
  if (!res.ok || !data) {
    const err = new Error(data?.message || "Can't reach the server. Please try again.");
    err.status = res.status;
    throw err;
  }
  return data;
}

const asUser = () => ({ "X-Client-Id": clientId() });
export const getDashboard = (date = today()) => request(`/api/dashboard?date=${date}`, { headers: asUser() });
const log = (action, body) => request(`/api/dashboard/${action}`, { method: "POST", headers: asUser(), body: { date: today(), ...body } });
export const addWalk = (steps, minutes) => log("walk", { steps, minutes, hour: new Date().getHours() });
export const addWater = () => log("water");
export const setMeal = (mealId, consumed) => log("meal", { mealId, consumed });
export const addFood = (food) => log("food", food);
export const removeFood = (id) => log("food/remove", { id });
export const getFoodStatus = () => request("/api/food/status");
export const searchFood = (name) => request(`/api/food/search?q=${encodeURIComponent(name)}`);
export const lookupBarcode = (code) => request(`/api/food/barcode/${encodeURIComponent(code)}`);
export const scanFood = (image) => request("/api/food/scan", { method: "POST", headers: asUser(), body: { image } });
export const addActivity = (activity) => log("activity", activity);
export const setSleep = (minutes) => log("sleep", { minutes });
export const setWorkout = (done, minutes) => log("workout", { done, minutes });

export const adminToken = () => sessionStorage.getItem(TOKEN_KEY);
export const adminLogout = () => sessionStorage.removeItem(TOKEN_KEY);
export async function adminLogin(email, password) {
  const { token } = await request("/api/admin/login", { method: "POST", body: { email, password } });
  sessionStorage.setItem(TOKEN_KEY, token);
}
const asAdmin = () => ({ Authorization: `Bearer ${adminToken()}` });
export const getAdminConfig = () => request("/api/admin/dashboard", { headers: asAdmin() });
export const saveAdminConfig = (config) => request("/api/admin/dashboard", { method: "PUT", headers: asAdmin(), body: config });
