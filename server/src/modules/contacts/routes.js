import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/requireRole.js";
import { validate } from "../../middleware/validate.js";
import { upload } from "../../middleware/upload.js";
import { asyncHandler } from "../../middleware/errorHandler.js";
import {
  uploadContacts,
  createContact,
  listContacts,
  deleteContact,
  createContactSchema,
} from "./controller.js";

const router = Router();

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many uploads, please try again later" },
});

router.use(authenticate, requireRole("ADMIN"));

router.post(
  "/upload",
  uploadLimiter,
  upload.single("file"),
  asyncHandler(uploadContacts)
);
router.post("/create", validate(createContactSchema), asyncHandler(createContact));
router.get("/", asyncHandler(listContacts));
router.delete("/:id", asyncHandler(deleteContact));

export default router;
