import Redis from "ioredis";
import { env } from "../config/env.js";

export function createRedisConnection() {
  const isTls = env.REDIS_URL.startsWith("rediss://");

  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    ...(isTls ? { tls: {} } : {}),
    retryStrategy(times) {
      return Math.min(times * 500, 5000);
    },
  });

  client.on("error", (err) => {
    console.error("Redis connection error:", err.message);
  });

  return client;
}

export const redis = createRedisConnection();
