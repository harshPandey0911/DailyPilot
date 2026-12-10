import { ValidationError } from "./dashboardConfig.js";

const str = (v) => (typeof v === "string" ? v.trim() : "");

function range(value, label, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) throw new ValidationError(`${label} must be between ${min} and ${max}.`);
  return n;
}

/** "+91 98765-43210", "098765 43210" and "9876543210" are the same Indian number. */
export function normalizePhone(value) {
  const raw = str(value);
  if (!/^\+?[0-9\s-]{10,15}$/.test(raw)) throw new ValidationError("Enter a valid mobile number.");
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10 && !raw.startsWith("+")) digits = `91${digits}`;
  return `+${digits}`;
}

/** Validates the signup body and returns only the fields we store. */
export function parseSignup(body = {}, { passwordRequired = true } = {}) {
  const name = str(body.name);
  if (name.length < 2 || name.length > 80) throw new ValidationError("Enter your full name.");
  const username = str(body.username).toLowerCase();
  if (!/^[a-z0-9._]{3,30}$/.test(username) || /^\.|\.$/.test(username)) throw new ValidationError("Invalid username.");
  const email = str(body.email).toLowerCase();
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new ValidationError("Enter a valid email address.");
  if (!["male", "female", "other"].includes(body.gender)) throw new ValidationError("Select your gender.");
  const dob = str(body.dob);
  if (dob && !/^\d{4}-\d{2}-\d{2}$/.test(dob)) throw new ValidationError("Invalid date of birth.");
  const clientId = str(body.clientId);
  const password = typeof body.password === "string" ? body.password : "";
  if (passwordRequired && (password.length < 8 || password.length > 128)) throw new ValidationError("Password must be 8 to 128 characters.");

  return {
    name,
    password,
    username,
    phone: normalizePhone(body.phone),
    email: email || undefined,
    age: range(body.age, "Age", 5, 120),
    dob: dob || undefined,
    weightKg: range(body.weightKg, "Weight", 20, 300),
    heightCm: range(body.heightCm, "Height", 50, 250),
    gender: body.gender,
    focusArea: "fitness",
    clientId: /^[A-Za-z0-9-]{8,64}$/.test(clientId) ? clientId : undefined,
  };
}

/** Fields a user may change on their own profile. Username, mobile and gender stay fixed. */
export function parseProfileUpdate(body = {}) {
  const name = str(body.name);
  if (name.length < 2 || name.length > 80) throw new ValidationError("Enter your full name.");
  const email = str(body.email).toLowerCase();
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new ValidationError("Enter a valid email address.");
  return {
    name,
    email,
    age: range(body.age, "Age", 5, 120),
    weightKg: range(body.weightKg, "Weight", 20, 300),
    heightCm: range(body.heightCm, "Height", 50, 250),
  };
}
