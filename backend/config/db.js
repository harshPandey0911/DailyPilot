import mongoose from "mongoose";

/** Connects to MongoDB using MONGODB_URI and DB_NAME. Never logs the URI (it contains the password). */
export async function connectDB() {
  const uri = (process.env.MONGODB_URI || "").trim();
  if (!uri) throw new Error("MONGODB_URI is not set in backend/.env");

  mongoose.connection.on("disconnected", () => console.warn("MongoDB disconnected"));
  mongoose.connection.on("reconnected", () => console.log("MongoDB reconnected"));

  await mongoose.connect(uri, {
    dbName: (process.env.DB_NAME || "").trim() || undefined,
    serverSelectionTimeoutMS: 10000,
  });
  console.log(`MongoDB connected (database: ${mongoose.connection.name})`);
}

export const isDbConnected = () => mongoose.connection.readyState === 1;
export const disconnectDB = () => mongoose.disconnect();
