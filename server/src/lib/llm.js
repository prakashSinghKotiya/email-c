import { env } from "../config/env.js";

function stripJsonFences(text) {
  const trimmed = text.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

export async function askJson({ system, user }) {
  const baseUrl = env.LLM_BASE_URL.replace(/\/+$/, "");
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.LLM_API_KEY}`,
    },
    body: JSON.stringify({
      model: env.LLM_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.2,
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => "");
    throw new Error(`LLM request failed (${response.status}): ${errBody.slice(0, 200)}`);
  }

  const data = await response.json();
  const rawContent = data?.choices?.[0]?.message?.content;
  if (typeof rawContent !== "string" || !rawContent.trim()) {
    throw new Error("LLM returned empty response content");
  }

  const cleaned = stripJsonFences(rawContent);
  try {
    return JSON.parse(cleaned);
  } catch (err) {
    throw new Error(`LLM returned invalid JSON: ${err.message}`);
  }
}
