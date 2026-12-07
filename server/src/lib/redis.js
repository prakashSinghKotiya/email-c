import Redis from "ioredis";
import { env } from "../config/env.js";

function buildRedisOptions({ lazyConnect = true } = {}) {
  const isTls = env.REDIS_URL.startsWith("rediss://");

  return {
    maxRetriesPerRequest: null, // Required by BullMQ
    enableReadyCheck: false,
    lazyConnect,
    connectTimeout: 5000,
    keepAlive: 10000,
    ...(isTls ? { tls: {} } : {}),
    retryStrategy(times) {
      return Math.min(times * 500, 5000);
    },
  };
}

function attachRedisLogs(client, label = "Redis") {
  if (client.__listenersAttached) return;
  client.__listenersAttached = true;

  client.on("error", (err) => {
    console.error(`${label} connection error:`, err.message);
  });
}

// Lazy singleton: only connects when a command or BullMQ Queue actually uses Redis
export function getRedisClient() {
  if (!globalThis._redis) {
    globalThis._redis = new Redis(env.REDIS_URL, buildRedisOptions({ lazyConnect: true }));
    attachRedisLogs(globalThis._redis, "Redis");
  }
  return globalThis._redis;
}

export const redis = getRedisClient();

// Dedicated connection for long-lived BullMQ Workers (blocking commands)
export function getWorkerRedisConnection() {
  if (!globalThis._redisWorker) {
    globalThis._redisWorker = new Redis(
      env.REDIS_URL,
      buildRedisOptions({ lazyConnect: false })
    );
    attachRedisLogs(globalThis._redisWorker, "Redis worker");
  }
  return globalThis._redisWorker;
}
