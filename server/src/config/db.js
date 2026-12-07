import mongoose from "mongoose";
import { env } from "./env.js";

const cache =
  globalThis._mongooseCache ??
  (globalThis._mongooseCache = { conn: null, promise: null });

export async function connectDB() {
  if (cache.conn && mongoose.connection.readyState === 1) {
    return cache.conn;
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
        throw err;
      });
  }

  cache.conn = await cache.promise;
  return cache.conn;
}
