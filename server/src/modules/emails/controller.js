import { z } from "zod";
import { Resume } from "../../models/Resume.js";
import { Contact } from "../../models/Contact.js";
import { Match } from "../../models/Match.js";
import { EmailJob } from "../../models/EmailJob.js";
import { askJson } from "../../lib/llm.js";
import { getEmailQueue } from "../../queues/emailQueue.js";

export const draftsSchema = z.object({
  contactIds: z
    .array(z.string().min(1))
    .min(1, "At least one contactId is required")
    .max(20, "Maximum 20 contacts per batch"),
});

export const updateDraftSchema = z
  .object({
    subject: z.string().trim().min(1).optional(),
    body: z.string().trim().min(1).optional(),
  })
  .refine((data) => data.subject !== undefined || data.body !== undefined, {
    message: "Provide subject or body to update",
  });

export const sendEmailsSchema = z.object({
  emailIds: z.array(z.string().min(1)).min(1, "At least one emailId is required"),
});

export const updateStatusSchema = z.object({
  status: z.literal("REPLIED"),
});

const llmEmailSchema = z.object({
  subject: z.string().trim().min(1),
  body: z.string().trim().min(1),
});

const DRAFT_SYSTEM_PROMPT =
  'Write a concise cold email (body under 120 words). Return ONLY JSON with keys "subject" and "body". Do not invent facts. Do not mention anything not provided. Sound human and short.';

async function generateDraftWithRetry(promptPayload) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const json = await askJson({
        system: DRAFT_SYSTEM_PROMPT,
        user: JSON.stringify(promptPayload),
      });
      const parsed = llmEmailSchema.safeParse(json);
      if (parsed.success) {
        return parsed.data;
      }
      lastError = new Error("LLM draft JSON validation failed");
    } catch (err) {
      lastError = err;
    }
  }
  const error = new Error(lastError?.message || "Failed to generate email draft");
  error.statusCode = 502;
  throw error;
}

export async function createDrafts(req, res) {
  const { contactIds } = req.body;

  const resume = await Resume.findOne({ userId: req.user.id }).lean();
  if (!resume) {
    return res.status(400).json({ error: "Please upload a resume first" });
  }

  const [contacts, matches] = await Promise.all([
    Contact.find({ _id: { $in: contactIds } }).lean(),
    Match.find({ userId: req.user.id, contactId: { $in: contactIds } }).lean(),
  ]);

  if (contacts.length === 0) {
    return res.status(404).json({ error: "No matching contacts found" });
  }

  const reasonsByContact = new Map(
    matches.map((m) => [m.contactId.toString(), m.reasons || []])
  );

  const drafts = [];
  for (const contact of contacts) {
    const reasons = reasonsByContact.get(contact._id.toString()) || [];
    const { subject, body } = await generateDraftWithRetry({
      senderResume: resume.parsed,
      recipient: {
        name: contact.name,
        company: contact.company,
        role: contact.role,
        city: contact.city,
      },
      matchReasons: reasons,
    });

    const job = await EmailJob.create({
      userId: req.user.id,
      contactId: contact._id,
      subject,
      body,
      status: "DRAFT",
    });

    drafts.push(job);
  }

  return res.status(201).json({ drafts });
}

export async function updateDraft(req, res) {
  const emailJob = await EmailJob.findOne({
    _id: req.params.id,
    userId: req.user.id,
  });

  if (!emailJob) {
    return res.status(404).json({ error: "Email not found" });
  }
  if (emailJob.status !== "DRAFT") {
    return res.status(400).json({ error: "Only DRAFT emails can be edited" });
  }

  if (req.body.subject !== undefined) emailJob.subject = req.body.subject;
  if (req.body.body !== undefined) emailJob.body = req.body.body;
  await emailJob.save();

  return res.json({ email: emailJob });
}

export async function sendEmails(req, res) {
  const { emailIds } = req.body;

  const emails = await EmailJob.find({
    _id: { $in: emailIds },
    userId: req.user.id,
    status: "DRAFT",
  });

  if (emails.length === 0) {
    return res.status(400).json({ error: "No eligible DRAFT emails found" });
  }

  const emailQueue = getEmailQueue();
  const queued = [];
  for (const emailJob of emails) {
    emailJob.status = "QUEUED";
    const queueJob = await emailQueue.add(
      "send-email",
      { emailJobId: emailJob._id.toString() },
      {
        attempts: 3,
        backoff: { type: "exponential", delay: 30000 },
        removeOnComplete: true,
      }
    );
    emailJob.queueJobId = String(queueJob.id);
    await emailJob.save();
    queued.push(emailJob);
  }

  return res.json({ queued });
}

export async function listEmails(req, res) {
  const filter = { userId: req.user.id };
  if (typeof req.query.status === "string" && req.query.status.trim()) {
    filter.status = req.query.status.trim().toUpperCase();
  }

  const emails = await EmailJob.find(filter)
    .sort({ createdAt: -1 })
    .populate("contactId")
    .lean();

  return res.json({ emails });
}

export async function markReplied(req, res) {
  const emailJob = await EmailJob.findOne({
    _id: req.params.id,
    userId: req.user.id,
  });

  if (!emailJob) {
    return res.status(404).json({ error: "Email not found" });
  }

  emailJob.status = req.body.status;
  await emailJob.save();

  return res.json({ email: emailJob });
}
