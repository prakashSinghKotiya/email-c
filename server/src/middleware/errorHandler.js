import multer from "multer";

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function isInfrastructureError(err) {
  const name = err?.name || "";
  const code = err?.code || "";
  const msg = (err?.message || "").toLowerCase();

  if (
    name === "MongooseServerSelectionError" ||
    name === "MongoNetworkError" ||
    name === "MongoTimeoutError" ||
    name === "MaxRetriesPerRequestError"
  ) {
    return true;
  }

  if (
    code === "ECONNREFUSED" ||
    code === "ETIMEDOUT" ||
    code === "EPIPE" ||
    code === "ENOTFOUND"
  ) {
    return true;
  }

  return (
    msg.includes("max number of clients reached") ||
    msg.includes("connection is closed") ||
    msg.includes("econnrefused") ||
    msg.includes("etimedout") ||
    msg.includes("epipe") ||
    msg.includes("noauth") ||
    msg.includes("buffering timed out")
  );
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

  if (isInfrastructureError(err)) {
    console.error("Infrastructure error:", err?.message || err);
    return res.status(503).json({
      error: "Service temporarily unavailable due to database or queue connection error",
    });
  }

  const statusCode = err?.statusCode || 500;
  const message =
    statusCode >= 500 ? err?.message || "Internal server error" : err.message;

  if (statusCode >= 500) {
    console.error("Server error:", err?.message || err);
  }

  return res.status(statusCode).json({ error: message });
}
