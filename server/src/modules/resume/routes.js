import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authenticate } from "../../middleware/authenticate.js";
import { upload } from "../../middleware/upload.js";
import { asyncHandler } from "../../middleware/errorHandler.js";
import { uploadResume, getMyResume } from "./controller.js";

const router = Router();

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many uploads, please try again later" },
});

router.use(authenticate);
router.post("/", uploadLimiter, upload.single("file"), asyncHandler(uploadResume));
router.get("/me", asyncHandler(getMyResume));

export default router;
