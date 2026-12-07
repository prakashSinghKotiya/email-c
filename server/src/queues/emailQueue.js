import { Queue } from "bullmq";
import { createRedisConnection } from "../lib/redis.js";

export const emailQueue = new Queue("email", {
  connection: createRedisConnection(),
});
