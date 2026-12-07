import { z } from "zod";
import { Resume } from "../../models/Resume.js";
import { extractText } from "../../lib/extractText.js";
import { askJson } from "../../lib/llm.js";
import { recomputeMatchesForUser } from "../matches/controller.js";

const resumeParsedSchema = z.object({
  name: z.string().default(""),
  education: z.array(z.string()).default([]),
  companies: z.array(z.string()).default([]),
  skills: z.array(z.string()).default([]),
  interests: z.array(z.string()).default([]),
  city: z.string().default(""),
  summary: z.string().default(""),
});

const RESUME_SYSTEM_PROMPT =
  "Return ONLY JSON with keys name, education[], companies[], skills[], interests[], city, summary. Use only information present in the resume. Use empty values if missing.";

async function parseResumeWithRetry(rawText) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const json = await askJson({
        system: RESUME_SYSTEM_PROMPT,
        user: rawText,
      });
      const validated = resumeParsedSchema.safeParse(json);
      if (validated.success) {
        return validated.data;
      }
      lastError = new Error(
        `Resume JSON validation failed: ${validated.error.issues[0]?.message || "invalid shape"}`
      );
    } catch (err) {
      lastError = err;
    }
  }
  const error = new Error(lastError?.message || "Failed to parse resume with LLM");
  error.statusCode = 502;
  throw error;
}

export async function uploadResume(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: "Resume file is required (field: file)" });
  }

  const rawText = await extractText(req.file);
  const parsed = await parseResumeWithRetry(rawText);

  const resume = await Resume.findOneAndUpdate(
    { userId: req.user.id },
    {
      userId: req.user.id,
      fileName: req.file.originalname,
      rawText,
      parsed,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  await recomputeMatchesForUser(resume);

  return res.status(200).json({
    resume: {
      id: resume._id.toString(),
      fileName: resume.fileName,
      parsed: resume.parsed,
      updatedAt: resume.updatedAt,
    },
  });
}

export async function getMyResume(req, res) {
  const resume = await Resume.findOne({ userId: req.user.id }).select("-rawText");
  if (!resume) {
    return res.status(404).json({ error: "Resume not found" });
  }
  return res.json({
    resume: {
      id: resume._id.toString(),
      fileName: resume.fileName,
      parsed: resume.parsed,
      updatedAt: resume.updatedAt,
    },
  });
}
