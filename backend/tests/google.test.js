import test from "node:test";
import assert from "node:assert/strict";
import { google, verifyGoogleCredential } from "../services/googleAuth.js";

const TOKEN = "x".repeat(40);
const withPayload = (p) => { google.verify = async () => p; };

test("verifyGoogleCredential accepts a verified token and lowercases the email", async () => {
  withPayload({ sub: "123", email: "Isha@Example.com", email_verified: true, name: "Isha" });
  assert.deepEqual(await verifyGoogleCredential(TOKEN, "client"), { sub: "123", email: "isha@example.com", name: "Isha" });
});

test("verifyGoogleCredential rejects unverified emails, bad tokens and a missing client id", async () => {
  withPayload({ sub: "1", email: "a@b.co", email_verified: false });
  await assert.rejects(() => verifyGoogleCredential(TOKEN, "client"), (e) => e.status === 401);
  google.verify = async () => { throw new Error("bad signature"); };
  await assert.rejects(() => verifyGoogleCredential(TOKEN, "client"), (e) => e.status === 401);
  await assert.rejects(() => verifyGoogleCredential(TOKEN, ""), (e) => e.status === 503);
  await assert.rejects(() => verifyGoogleCredential("short", "client"), (e) => e.status === 400);
});
