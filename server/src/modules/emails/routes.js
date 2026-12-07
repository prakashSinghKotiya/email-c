import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { validate } from "../../middleware/validate.js";
import { asyncHandler } from "../../middleware/errorHandler.js";
import {
  createDrafts,
  updateDraft,
  sendEmails,
  listEmails,
  markReplied,
  draftsSchema,
  updateDraftSchema,
  sendEmailsSchema,
  updateStatusSchema,
} from "./controller.js";

const router = Router();

router.use(authenticate);

router.post("/drafts", validate(draftsSchema), asyncHandler(createDrafts));
router.patch("/:id", validate(updateDraftSchema), asyncHandler(updateDraft));
router.post("/send", validate(sendEmailsSchema), asyncHandler(sendEmails));
router.get("/", asyncHandler(listEmails));
router.patch(
  "/:id/status",
  validate(updateStatusSchema),
  asyncHandler(markReplied)
);

export default router;
