import { z } from "zod";
import { Resume } from "../../models/Resume.js";
import { Contact } from "../../models/Contact.js";
import { Match } from "../../models/Match.js";

const STOP_WORDS = new Set([
  "and", "the", "for", "with", "from", "that", "this", "into", "over",
  "lead", "head", "team", "work", "role", "senior", "junior", "staff",
]);

export function matchContacts(resume, contacts) {
  const parsed = resume.parsed || {};
  const skillMap = new Map();
  for (const s of parsed.skills || []) {
    const trimmed = s.trim();
    if (trimmed) skillMap.set(trimmed.toLowerCase(), { label: trimmed, kind: "skill" });
  }
  const interestMap = new Map();
  for (const i of parsed.interests || []) {
    const trimmed = i.trim();
    if (trimmed) interestMap.set(trimmed.toLowerCase(), { label: trimmed, kind: "interest" });
  }

  const companiesSet = new Set(
    (parsed.companies || []).map((c) => c.trim().toLowerCase()).filter(Boolean)
  );
  const resumeCity = (parsed.city || "").trim().toLowerCase();
  const summaryLower = (parsed.summary || "").toLowerCase();

  return contacts.map((contact) => {
    let score = 0;
    const reasons = [];

    // +3 for each overlap between resume skills/interests and contact.tags
    const seenTags = new Set();
    for (const tag of contact.tags || []) {
      const key = tag.trim().toLowerCase();
      if (!key || seenTags.has(key)) continue;
      seenTags.add(key);

      if (skillMap.has(key)) {
        score += 3;
        reasons.push(`Shared skill: ${skillMap.get(key).label}`);
      } else if (interestMap.has(key)) {
        score += 3;
        reasons.push(`Shared interest: ${interestMap.get(key).label}`);
      }
    }

    // +2 if contact.company appears in resume.companies
    const contactCompany = (contact.company || "").trim();
    if (contactCompany && companiesSet.has(contactCompany.toLowerCase())) {
      score += 2;
      reasons.push(`Shared past company: ${contactCompany}`);
    }

    // +2 if the city is the same
    const contactCity = (contact.city || "").trim();
    if (resumeCity && contactCity && resumeCity === contactCity.toLowerCase()) {
      score += 2;
      reasons.push(`Same city: ${contactCity}`);
    }

    // +1 if the contact role contains a keyword from the resume summary
    if (summaryLower && contact.role) {
      const roleWords = contact.role
        .toLowerCase()
        .split(/[^a-z0-9+#.]+/)
        .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
      const matchedWord = roleWords.find((word) => summaryLower.includes(word));
      if (matchedWord) {
        score += 1;
        reasons.push(`Role keyword match: ${matchedWord}`);
      }
    }

    return {
      userId: resume.userId,
      contactId: contact._id,
      score,
      reasons,
    };
  });
}

export async function recomputeMatchesForUser(resume) {
  const contacts = await Contact.find().lean();
  await Match.deleteMany({ userId: resume.userId });

  if (contacts.length === 0) {
    return [];
  }

  const docs = matchContacts(resume, contacts);
  return Match.insertMany(docs, { ordered: false });
}

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export async function getMatches(req, res) {
  const query = listQuerySchema.safeParse(req.query);
  if (!query.success) {
    return res.status(400).json({ error: "Invalid limit parameter" });
  }

  const resume = await Resume.findOne({ userId: req.user.id });
  if (!resume) {
    return res.json({ matches: [] });
  }

  const [contactCount, matchCount, latestMatch] = await Promise.all([
    Contact.countDocuments(),
    Match.countDocuments({ userId: req.user.id }),
    Match.findOne({ userId: req.user.id }).sort({ updatedAt: -1 }).select("updatedAt"),
  ]);

  const needsRecompute =
    matchCount !== contactCount ||
    (contactCount > 0 && (!latestMatch || resume.updatedAt > latestMatch.updatedAt));

  if (needsRecompute) {
    await recomputeMatchesForUser(resume);
  }

  const matches = await Match.find({ userId: req.user.id })
    .sort({ score: -1, updatedAt: -1 })
    .limit(query.data.limit)
    .populate("contactId")
    .lean();

  const formatted = matches
    .filter((m) => m.contactId)
    .map((m) => ({
      id: m._id.toString(),
      score: m.score,
      reasons: m.reasons,
      contact: m.contactId,
    }));

  return res.json({ matches: formatted });
}
