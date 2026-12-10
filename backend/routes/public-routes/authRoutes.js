import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { Router } from "express";
import { handle } from "../../controllers/userControllers/dashboardController.js";
import { User } from "../../models/User.js";
import { hashPassword, verifyPassword } from "../../services/password.js";
import { requireUser } from "../../middleware/userAuth.js";
import { getEnv } from "../../config/env.js";
import { verifyGoogleCredential } from "../../services/googleAuth.js";
import { normalizePhone, parseProfileUpdate, parseSignup } from "../../services/signupInput.js";
import { issueUserToken } from "../../services/userToken.js";

const router = Router();
const MAX_FAILS = 8;
const WINDOW_MS = 15 * 60 * 1000;
const fails = new Map(); // ip -> { count, until }

const publicUser = (u) => ({ id: u.id, name: u.name, username: u.username, gender: u.gender, clientId: u.clientId });
const newClientId = () => randomBytes(16).toString("hex");

router.post("/signup", handle(async (req, res) => {
  const withGoogle = typeof req.body?.googleCredential === "string" && req.body.googleCredential !== "";
  const { password, ...data } = parseSignup(req.body, { passwordRequired: !withGoogle });
  try {
    let extra = { passwordHash: password ? await hashPassword(password) : undefined };
    if (withGoogle) {
      // the email and Google id come from Google's verified token, never from the form
      const g = await verifyGoogleCredential(req.body.googleCredential, getEnv().googleClientId);
      extra = { googleId: g.sub };
      data.email = g.email;
    }
    const user = await User.create({ ...data, ...extra, clientId: data.clientId ?? newClientId() });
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

/**
 * "Continue with Google": an existing account (same Google id, or same verified email) is logged in.
 * A new person gets { needsProfile: true } and finishes the usual signup form (no password needed).
 */
router.post("/google", handle(async (req, res) => {
  const g = await verifyGoogleCredential(req.body?.credential, getEnv().googleClientId);
  let user = await User.findOne({ googleId: g.sub });
  if (!user) {
    user = await User.findOne({ email: g.email });
    if (user) { user.googleId = g.sub; await user.save(); } // link: Google confirmed this email
  }
  if (!user) return res.json({ needsProfile: true, profile: { name: g.name, email: g.email } });
  if (!user.clientId) { user.clientId = newClientId(); await user.save(); }
  return res.json({ token: issueUserToken(user.id), user: publicUser(user) });
}));

const profile = (u) => ({
  id: u.id, name: u.name, username: u.username, phone: u.phone, email: u.email ?? "", age: u.age, dob: u.dob ?? "",
  weightKg: u.weightKg, heightCm: u.heightCm, gender: u.gender, focusArea: u.focusArea, createdAt: u.createdAt,
});
const findMe = (req, select = "") => (mongoose.isValidObjectId(req.userId) ? User.findById(req.userId).select(select) : null);

router.get("/me", requireUser, handle(async (req, res) => {
  const user = await findMe(req);
  if (!user) return res.status(401).json({ message: "Please log in again." });
  return res.json({ user: profile(user) });
}));

router.put("/me", requireUser, handle(async (req, res) => {
  const { email, ...rest } = parseProfileUpdate(req.body);
  const update = email ? { $set: { ...rest, email } } : { $set: rest, $unset: { email: "" } };
  const user = mongoose.isValidObjectId(req.userId) ? await User.findByIdAndUpdate(req.userId, update, { new: true }) : null;
  if (!user) return res.status(401).json({ message: "Please log in again." });
  return res.json({ user: profile(user) });
}));

router.post("/password", requireUser, handle(async (req, res) => {
  const key = `pw:${req.userId}`;
  const now = Date.now();
  const entry = fails.get(key);
  if (entry && entry.until > now && entry.count >= MAX_FAILS) return res.status(429).json({ message: "Too many attempts. Try again in a few minutes." });
  const next = String(req.body?.newPassword ?? "");
  if (next.length < 8 || next.length > 128) return res.status(400).json({ message: "New password must be 8 to 128 characters." });
  const user = await findMe(req, "+passwordHash");
  if (!user) return res.status(401).json({ message: "Please log in again." });
  if (!user.passwordHash || !(await verifyPassword(String(req.body?.currentPassword ?? ""), user.passwordHash))) {
    fails.set(key, { count: entry && entry.until > now ? entry.count + 1 : 1, until: now + WINDOW_MS });
    return res.status(401).json({ message: "Current password is wrong." });
  }
  fails.delete(key);
  user.passwordHash = await hashPassword(next);
  await user.save();
  return res.json({ ok: true });
}));

export default router;
