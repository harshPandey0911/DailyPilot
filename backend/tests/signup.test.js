import test from "node:test";
import assert from "node:assert/strict";
import { normalizePhone, parseSignup } from "../services/signupInput.js";

const body = { name: "Test User", username: "test.user", phone: "9876543210", password: "longenough1", age: 22, weightKg: 47, heightCm: 160, gender: "female" };

test("same number in different formats normalizes identically", () => {
  for (const p of ["9876543210", "+91 98765 43210", "098765-43210"]) assert.equal(normalizePhone(p), "+919876543210");
});

test("parseSignup accepts a valid profile and rejects bad input", () => {
  assert.equal(parseSignup(body).email, undefined);
  assert.throws(() => parseSignup({ ...body, username: "a b" }), /username/);
  assert.throws(() => parseSignup({ ...body, weightKg: 5 }), /Weight/);
});

import { hashPassword, verifyPassword } from "../services/password.js";
import { issueUserToken, readUserToken } from "../services/userToken.js";

test("password hashes verify only for the right password and are salted", async () => {
  const a = await hashPassword("fitness@123");
  assert.equal(await verifyPassword("fitness@123", a), true);
  assert.equal(await verifyPassword("fitness@124", a), false);
  assert.notEqual(a, await hashPassword("fitness@123"));
  assert.equal(await verifyPassword("x", ""), false);
});

test("user tokens round-trip and reject tampering", () => {
  const t = issueUserToken("abc", "secret");
  assert.equal(readUserToken(t, "secret"), "abc");
  assert.equal(readUserToken(t, "other"), null);
  assert.equal(readUserToken(t.slice(0, -2) + "xx", "secret"), null);
});

test("parseSignup requires a password", () => {
  assert.throws(() => parseSignup({ ...body, password: "short" }), /Password/);
  assert.equal(parseSignup({ ...body, password: "longenough1" }).password, "longenough1");
});

import { parseProfileUpdate } from "../services/signupInput.js";

test("parseProfileUpdate validates editable fields only", () => {
  const ok = parseProfileUpdate({ name: "New Name", email: "", age: 30, weightKg: 60, heightCm: 165, username: "ignored", gender: "male" });
  assert.deepEqual(ok, { name: "New Name", email: "", age: 30, weightKg: 60, heightCm: 165 });
  assert.throws(() => parseProfileUpdate({ name: "A", age: 30, weightKg: 60, heightCm: 165 }), /name/);
  assert.throws(() => parseProfileUpdate({ name: "Ok Name", email: "bad", age: 30, weightKg: 60, heightCm: 165 }), /email/);
  assert.throws(() => parseProfileUpdate({ name: "Ok Name", age: 30, weightKg: 5, heightCm: 165 }), /Weight/);
});
