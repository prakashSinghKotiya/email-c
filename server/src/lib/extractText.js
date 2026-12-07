import pdfParse from "pdf-parse/lib/pdf-parse.js";
import mammoth from "mammoth";

const PDF_MIME = "application/pdf";
const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export async function extractText(file) {
  const name = (file.originalname || "").toLowerCase();
  const mime = (file.mimetype || "").toLowerCase();

  let text = "";
  if (mime === PDF_MIME || name.endsWith(".pdf")) {
    const data = await pdfParse(file.buffer);
    text = data.text || "";
  } else if (mime === DOCX_MIME || name.endsWith(".docx")) {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    text = result.value || "";
  } else {
    const err = new Error("Only PDF or DOCX files are supported");
    err.statusCode = 400;
    throw err;
  }

  const cleaned = text.trim();
  if (!cleaned) {
    const err = new Error("Uploaded file contains no extractable text");
    err.statusCode = 400;
    throw err;
  }

  return cleaned;
}
