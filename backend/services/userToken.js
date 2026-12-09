import { createHmac, timingSafeEqual } from "node:crypto";

const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const sign = (payload, secret) => createHmac("sha256", secret).update(payload).digest("base64url");

export function issueUserToken(userId, secret = process.env.JWT_SECRET || "") {
  if (!secret) throw new Error("JWT_SECRET is not set");
  const payload = Buffer.from(JSON.stringify({ role: "user", sub: String(userId), exp: Date.now() + TTL_MS })).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

/** Returns the user id for a valid, unexpired token; otherwise null. */
export function readUserToken(token, secret = process.env.JWT_SECRET || "") {
  const [payload, signature] = String(token ?? "").split(".");
  if (!secret || !payload || !signature) return null;
  const good = Buffer.from(sign(payload, secret));
  const given = Buffer.from(signature);
  if (good.length !== given.length || !timingSafeEqual(good, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return data.role === "user" && data.exp > Date.now() ? data.sub : null;
  } catch {
    return null;
  }
}
