import multer from "multer";

const ALLOWED_MIMES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    const name = (file.originalname || "").toLowerCase();
    const mime = (file.mimetype || "").toLowerCase();
    if (ALLOWED_MIMES.has(mime) || name.endsWith(".pdf") || name.endsWith(".docx")) {
      return cb(null, true);
    }
    const err = new Error("Only PDF or DOCX files are allowed");
    err.statusCode = 400;
    return cb(err);
  },
});
