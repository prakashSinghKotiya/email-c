import { z } from "zod";
import { Contact } from "../../models/Contact.js";
import { Match } from "../../models/Match.js";
import { extractText } from "../../lib/extractText.js";
import { askJson } from "../../lib/llm.js";

export const createContactSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  company: z.string().trim().default(""),
  email: z.string().trim().toLowerCase().email("Valid email is required"),
  role: z.string().trim().default(""),
  city: z.string().trim().default(""),
  tags: z.array(z.string().trim()).default([]),
});

const CONTACTS_SYSTEM_PROMPT =
  'Extract all contacts from the text. Return ONLY JSON in the format { "contacts": [ { "name": "", "company": "", "email": "", "role": "", "city": "", "tags": [] } ] }. Use empty string or [] if a field is missing.';

function splitIntoChunks(text, maxLen = 6000) {
  if (text.length <= maxLen) return [text];
  const chunks = [];
  let start = 0;
  while (start < text.length) {
    let end = start + maxLen;
    if (end < text.length) {
      const lastNewline = text.lastIndexOf("\n", end);
      if (lastNewline > start + maxLen * 0.5) {
        end = lastNewline;
      }
    }
    chunks.push(text.slice(start, end));
    start = end;
  }
  return chunks;
}

export async function uploadContacts(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: "Contacts file is required (field: file)" });
  }

  const rawText = await extractText(req.file);
  const chunks = splitIntoChunks(rawText, 6000);

  const validByEmail = new Map();
  let skipped = 0;

  for (const chunk of chunks) {
    const result = await askJson({
      system: CONTACTS_SYSTEM_PROMPT,
      user: chunk,
    });

    const rawItems = Array.isArray(result)
      ? result
      : Array.isArray(result?.contacts)
      ? result.contacts
      : [];

    for (const item of rawItems) {
      const parsed = createContactSchema.safeParse(item);
      if (!parsed.success) {
        skipped++;
        continue;
      }
      validByEmail.set(parsed.data.email, parsed.data);
    }
  }

  const contactsToUpsert = Array.from(validByEmail.values());
  if (contactsToUpsert.length === 0) {
    return res.json({ inserted: 0, updated: 0, skipped });
  }

  const ops = contactsToUpsert.map((c) => ({
    updateOne: {
      filter: { email: c.email },
      update: {
        $set: {
          name: c.name,
          company: c.company,
          role: c.role,
          city: c.city,
          tags: c.tags,
        },
        $setOnInsert: {
          email: c.email,
          createdBy: req.user.id,
        },
      },
      upsert: true,
    },
  }));

  const bulkResult = await Contact.bulkWrite(ops, { ordered: false });

  return res.json({
    inserted: bulkResult.upsertedCount || 0,
    updated: bulkResult.modifiedCount || 0,
    skipped,
  });
}

export async function createContact(req, res) {
  const contact = await Contact.create({
    ...req.body,
    createdBy: req.user.id,
  });
  return res.status(201).json({ contact });
}

export async function listContacts(req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";

  const filter = q
    ? {
        $or: [
          { name: { $regex: q, $options: "i" } },
          { company: { $regex: q, $options: "i" } },
          { email: { $regex: q, $options: "i" } },
          { role: { $regex: q, $options: "i" } },
          { city: { $regex: q, $options: "i" } },
          { tags: { $regex: q, $options: "i" } },
        ],
      }
    : {};

  const [contacts, total] = await Promise.all([
    Contact.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Contact.countDocuments(filter),
  ]);

  return res.json({ contacts, total, page, limit });
}

export async function deleteContact(req, res) {
  const contact = await Contact.findByIdAndDelete(req.params.id);
  if (!contact) {
    return res.status(404).json({ error: "Contact not found" });
  }
  await Match.deleteMany({ contactId: contact._id });
  return res.json({ message: "Contact deleted" });
}
