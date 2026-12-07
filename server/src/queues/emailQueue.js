import { Queue } from "bullmq";
import { redis } from "../lib/redis.js";

export const emailQueue =
  globalThis._emailQueue ??
  (globalThis._emailQueue = new Queue("email", {
    connection: redis,
  }));
