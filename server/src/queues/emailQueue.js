import { Queue } from "bullmq";
import { getRedisClient } from "../lib/redis.js";

export function getEmailQueue() {
  if (!globalThis._emailQueue) {
    globalThis._emailQueue = new Queue("email", {
      connection: getRedisClient(),
    });
  }
  return globalThis._emailQueue;
}
