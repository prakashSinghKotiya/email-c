import mongoose from "mongoose";
import { env } from "./env.js";

const cache =
  globalThis._mongooseCache ??
  (globalThis._mongooseCache = { conn: null, promise: null });

export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // Clear stale cached promise if connection dropped so we actually reconnect
  if (mongoose.connection.readyState !== 2) {
    cache.promise = null;
    cache.conn = null;
  }

  if (!cache.promise) {
    cache.promise = mongoose
      .connect(env.MONGO_URI, {
        serverSelectionTimeoutMS: 5000,
      })
      .then((m) => {
        console.log("Connected to MongoDB");
        return m;
      })
      .catch((err) => {
        cache.promise = null;
        cache.conn = null;
        throw err;
      });
  }

  cache.conn = await cache.promise;
  return cache.conn;
}
