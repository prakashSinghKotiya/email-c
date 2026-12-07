import multer from "multer";

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "File size exceeds 5 MB limit" });
    }
    return res.status(400).json({ error: err.message });
  }

  if (err?.name === "CastError") {
    return res.status(400).json({ error: "Invalid ID format" });
  }

  if (err?.code === 11000) {
    return res.status(409).json({ error: "Duplicate record already exists" });
  }

  const statusCode = err?.statusCode || 500;
  const message =
    statusCode >= 500 ? err?.message || "Internal server error" : err.message;

  if (statusCode >= 500) {
    console.error("Server error:", err?.message || err);
  }

  return res.status(statusCode).json({ error: message });
}
