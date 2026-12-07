import { pathToFileURL } from "node:url";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { getRedisClient } from "./lib/redis.js";
import { startEmailWorker } from "./workers/emailWorker.js";
import { errorHandler } from "./middleware/errorHandler.js";
import authRoutes from "./modules/auth/routes.js";
import resumeRoutes from "./modules/resume/routes.js";
import contactRoutes from "./modules/contacts/routes.js";
import matchRoutes from "./modules/matches/routes.js";
import emailRoutes from "./modules/emails/routes.js";

const app = express();

app.set("trust proxy", 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

const allowedOrigin = env.FRONTEND_URL.replace(/\/+$/, "");
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || origin.replace(/\/+$/, "") === allowedOrigin) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests, please try again later" },
  })
);

app.get("/health", async (_req, res) => {
  try {
    await connectDB();
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        status: "error",
        db: "disconnected",
      });
    }

    const redis = getRedisClient();
    await Promise.race([
      redis.ping(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Redis ping timed out")), 2000)
      ),
    ]);

    return res.json({
      status: "ok",
      db: "connected",
      redis: "ok",
    });
  } catch (err) {
    return res.status(503).json({
      status: "error",
      error: err?.message || "Service unavailable",
    });
  }
});

// Ensure MongoDB connection is ready for API routes (important for serverless cold starts)
app.use(async (_req, _res, next) => {
  try {
    await connectDB();
    return next();
  } catch (err) {
    return next(err);
  }
});

app.use("/auth", authRoutes);
app.use("/resume", resumeRoutes);
app.use("/admin/contacts", contactRoutes);
app.use("/matches", matchRoutes);
app.use("/emails", emailRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use(errorHandler);

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  connectDB()
    .then(() => {
      startEmailWorker();
      app.listen(env.PORT, () => {
        console.log(
          `Server listening on port ${env.PORT} (TEST_MODE=${env.TEST_MODE})`
        );
      });
    })
    .catch((err) => {
      console.error("Failed to start server:", err);
      process.exit(1);
    });
}

export default app;
