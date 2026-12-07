import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import authRoutes from "./modules/auth/routes.js";
import resumeRoutes from "./modules/resume/routes.js";
import contactRoutes from "./modules/contacts/routes.js";
import matchRoutes from "./modules/matches/routes.js";
import emailRoutes from "./modules/emails/routes.js";
import { connectDB } from "./config/db.js";
import { startEmailWorker } from "./workers/emailWorker.js";

const app = express();
try{
  await connectDB();
}catch(err){ console.log("db error")}
  
  startEmailWorker();

  

app.use(helmet());
app.use(
  cors({
    origin: env.FRONTEND_URL,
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

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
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

app.listen(env.PORT, () => {
    console.log(`Server listening on port ${env.PORT} (TEST_MODE=${env.TEST_MODE})`);
  });
