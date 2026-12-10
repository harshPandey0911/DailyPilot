import { readUserToken } from "../services/userToken.js";

/** Requires "Authorization: Bearer <user token>" and puts the user id on req.userId. */
export function requireUser(req, res, next) {
  const id = readUserToken((req.headers.authorization || "").replace(/^Bearer /, ""));
  if (!id) return res.status(401).json({ message: "Please log in." });
  req.userId = id;
  return next();
}
