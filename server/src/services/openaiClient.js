import { openai, MODELS } from "./client.js";
import { buildChatMessages } from "../prompts/buildPrompt.js";

function parseResponse(raw) {
  const empty = { suggestions: [], detected_stage: null, stage_reasoning: null };
  if (!raw) return empty;

  try {
    const obj = JSON.parse(raw);
    const suggestions = Array.isArray(obj.suggestions)
      ? obj.suggestions
          .map((s) => (typeof s === "string" ? s.trim() : ""))
          .filter(Boolean)
          .slice(0, 3)
      : [];
    return {
      suggestions,
      detected_stage:
        typeof obj.detected_stage === "string" ? obj.detected_stage : null,
      stage_reasoning:
        typeof obj.stage_reasoning === "string" ? obj.stage_reasoning : null,
    };
  } catch {
    // Fallback: tenta extrair sugestões soltas se o JSON falhar.
    const suggestions = raw
      .split(/\n+/)
      .map((l) => l.replace(/^[\-\d\.\)\s]+/, "").trim())
      .filter(Boolean)
      .slice(0, 3);
    return { ...empty, suggestions };
  }
}

export async function generateSuggestions(input) {
  const { system, user, temperature } = buildChatMessages(input);

  const completion = await openai.chat.completions.create({
    model: MODELS.chat,
    temperature,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });

  const raw = completion.choices?.[0]?.message?.content || "";
  const parsed = parseResponse(raw);

  if (parsed.suggestions.length === 0) {
    throw new Error("Modelo não retornou sugestões válidas.");
  }
  return parsed;
}
