import { randomBytes } from "node:crypto";
import { Router } from "express";
import { handle } from "../../controllers/userControllers/dashboardController.js";
import { User } from "../../models/User.js";
import { hashPassword, verifyPassword } from "../../services/password.js";
import { normalizePhone, parseSignup } from "../../services/signupInput.js";
import { issueUserToken } from "../../services/userToken.js";

const router = Router();
const MAX_FAILS = 8;
const WINDOW_MS = 15 * 60 * 1000;
const fails = new Map(); // ip -> { count, until }

const publicUser = (u) => ({ id: u.id, name: u.name, username: u.username, gender: u.gender, clientId: u.clientId });
const newClientId = () => randomBytes(16).toString("hex");

router.post("/signup", handle(async (req, res) => {
  const { password, ...data } = parseSignup(req.body);
  try {
    const user = await User.create({ ...data, clientId: data.clientId ?? newClientId(), passwordHash: await hashPassword(password) });
    return res.status(201).json({ token: issueUserToken(user.id), user: publicUser(user) });
  } catch (err) {
    if (err?.code !== 11000) throw err;
    const key = Object.keys(err.keyPattern ?? err.keyValue ?? {})[0];
    const field = key === "phone" ? "mobile number" : key === "email" ? "email" : "username";
    return res.status(409).json({ message: `This ${field} is already registered.` });
  }
}));

/** identifier = username, mobile number or email */
function findFilter(identifier) {
  const id = String(identifier ?? "").trim();
  if (/^\+?[0-9\s-]{10,15}$/.test(id)) return { phone: normalizePhone(id) };
  if (id.includes("@")) return { email: id.toLowerCase() };
  return { username: id.toLowerCase() };
}

router.post("/login", handle(async (req, res) => {
  const now = Date.now();
  const entry = fails.get(req.ip);
  if (entry && entry.until > now && entry.count >= MAX_FAILS) return res.status(429).json({ message: "Too many attempts. Try again in a few minutes." });

  const password = String(req.body?.password ?? "");
  const user = password && password.length <= 128
    ? await User.findOne(findFilter(req.body?.identifier)).select("+passwordHash")
    : null;
  // same work and same message whether the account is missing or the password is wrong
  const ok = await verifyPassword(password, user?.passwordHash ?? "00:00");
  if (!user || !user.passwordHash || !ok) {
    fails.set(req.ip, { count: entry && entry.until > now ? entry.count + 1 : 1, until: now + WINDOW_MS });
    return res.status(401).json({ message: "Wrong username or password." });
  }
  fails.delete(req.ip);
  if (!user.clientId) { user.clientId = newClientId(); await user.save(); }
  return res.json({ token: issueUserToken(user.id), user: publicUser(user) });
}));

export default router;
