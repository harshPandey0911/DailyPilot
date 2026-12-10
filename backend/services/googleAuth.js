import { OAuth2Client } from "google-auth-library";
import { ApiError } from "./portraitService.js";

let client;
const defaultVerify = async (credential, clientId) => {
  client ??= new OAuth2Client();
  // checks the signature, expiry, issuer and that the token was issued for OUR client id
  const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId });
  return ticket.getPayload();
};

// `verify` is replaceable so tests never need a real Google token.
export const google = { verify: defaultVerify };

/** Returns { sub, email, name } for a valid Google ID token with a verified email; otherwise throws ApiError. */
export async function verifyGoogleCredential(credential, clientId) {
  if (!clientId) throw new ApiError(503, "Google login isn't set up on this server yet.");
  if (typeof credential !== "string" || credential.length < 20 || credential.length > 4096) throw new ApiError(400, "Missing Google sign-in.");
  let payload;
  try {
    payload = await google.verify(credential, clientId);
  } catch {
    throw new ApiError(401, "Google sign-in expired or invalid. Please try again.");
  }
  if (!payload?.sub || !payload.email || payload.email_verified !== true) throw new ApiError(401, "Your Google email isn't verified.");
  return { sub: String(payload.sub), email: String(payload.email).toLowerCase(), name: String(payload.name ?? "").slice(0, 80) };
}
