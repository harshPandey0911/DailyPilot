import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const TTL_MS = 8 * 60 * 60 * 1000;
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const fails = new Map(); // ip -> { count, until }

const env = () => ({
  email: (process.env.ADMIN_EMAIL || "").trim().toLowerCase(),
  password: process.env.ADMIN_PASSWORD || "",
  secret: process.env.JWT_SECRET || "",
});
const same = (a, b) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
const sign = (payload, secret) => createHmac("sha256", secret).update(payload).digest("base64url");
const fail = (res, status, message) => res.status(status).json({ message });

export function adminLogin(req, res) {
  const { email, password, secret } = env();
  if (!email || !password || !secret) return fail(res, 503, "Admin login is not configured on the server.");

  const now = Date.now();
  const entry = fails.get(req.ip);
  if (entry && entry.until > now && entry.count >= MAX_FAILS) return fail(res, 429, "Too many attempts. Try again later.");

  const okEmail = same(String(req.body?.email ?? "").trim().toLowerCase(), email);
  const okPass = same(String(req.body?.password ?? ""), password);
  if (!okEmail || !okPass) {
    const count = entry && entry.until > now ? entry.count + 1 : 1;
    fails.set(req.ip, { count, until: now + WINDOW_MS });
    return fail(res, 401, "Wrong email or password.");
  }
  fails.delete(req.ip);
  const payload = Buffer.from(JSON.stringify({ role: "admin", exp: now + TTL_MS })).toString("base64url");
  return res.json({ token: `${payload}.${sign(payload, secret)}` });
}

export function requireAdmin(req, res, next) {
  const { secret } = env();
  const [payload, signature] = (req.headers.authorization || "").replace(/^Bearer /, "").split(".");
  if (!secret || !payload || !signature || !same(signature, sign(payload, secret))) return fail(res, 401, "Please log in as admin.");
  const data = JSON.parse(Buffer.from(payload, "base64url").toString());
  if (data.role !== "admin" || data.exp < Date.now()) return fail(res, 401, "Session expired. Please log in again.");
  return next();
}
