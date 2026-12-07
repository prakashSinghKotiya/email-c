import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../middleware/errorHandler.js";
import { getMatches } from "./controller.js";

const router = Router();

router.use(authenticate);
router.get("/", asyncHandler(getMatches));

export default router;
