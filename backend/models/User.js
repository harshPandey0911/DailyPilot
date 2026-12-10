import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    username: { type: String, required: true, unique: true },
    phone: { type: String, required: true, unique: true },
    email: String,
    age: Number,
    dob: String,
    weightKg: Number,
    heightCm: Number,
    gender: String,
    focusArea: String,
    googleId: { type: String, index: { unique: true, sparse: true } }, // set for accounts linked to Google
    passwordHash: { type: String, select: false }, // scrypt hash; never returned by default
    clientId: String, // links this profile to the browser's dashboard logs until login exists
  },
  { timestamps: true }
);

// Own collection: the shared "users" collection holds other accounts and a unique email index.
export const User = mongoose.model("AppUser", userSchema, "app_users");
