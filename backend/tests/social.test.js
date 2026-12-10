import test from "node:test";
import assert from "node:assert/strict";
import { cleanPhoto, cleanText, serializePost, statsFromActivity } from "../services/socialInput.js";

const PIXEL = "data:image/png;base64," + Buffer.from("tiny").toString("base64");

test("cleanText trims, enforces length and required", () => {
  assert.equal(cleanText("  hi  ", "Caption", 10), "hi");
  assert.throws(() => cleanText("x".repeat(11), "Caption", 10), /too long/);
  assert.throws(() => cleanText("   ", "Comment", 10, true), /empty/);
});

test("cleanPhoto only accepts small image data URLs", () => {
  assert.equal(cleanPhoto(""), "");
  assert.equal(cleanPhoto(PIXEL), PIXEL);
  assert.throws(() => cleanPhoto("https://evil.example/x.png"), /JPEG, PNG or WebP/);
  assert.throws(() => cleanPhoto("data:text/html;base64,PGI+"), /JPEG, PNG or WebP/);
  assert.throws(() => cleanPhoto("data:image/jpeg;base64," + Buffer.alloc(400 * 1024).toString("base64")), /too large/);
});

test("statsFromActivity copies only known fields and caps the route", () => {
  const s = statsFromActivity({ type: "run", distanceM: 5000, minutes: 30, steps: 7000, kcal: 375, secret: "x", route: Array.from({ length: 500 }, () => [1, 2]) });
  assert.equal(s.secret, undefined);
  assert.equal(s.route.length, 300);
});

test("serializePost marks my likes and my own posts", () => {
  const me = "a1";
  const p = { _id: "p1", userId: "a1", kind: "text", text: "hello", photo: "", stats: {}, createdAt: new Date(0), likes: ["a1", "b2"], commentCount: 3 };
  const out = serializePost(p, new Map([["a1", { name: "Me", username: "me", gender: "female" }]]), me);
  assert.deepEqual([out.liked, out.likes, out.mine, out.comments, out.user.username], [true, 2, true, 3, "me"]);
  assert.equal(serializePost({ ...p, userId: "zz" }, new Map(), me).user.name, "Deleted user");
});
