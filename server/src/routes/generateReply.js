import { generateSuggestions } from "../services/openaiClient.js";
import { profiles } from "../prompts/profiles.js";
import { loadRecentPicks } from "../storage/picks.js";
import { enrichMessagesWithMedia } from "../media/process.js";

// Validação simples e explícita. Sem Zod para não inflar dependências.
function validatePayload(body) {
  if (!body || typeof body !== "object") {
    return "Payload inválido.";
  }
  const { messages, tone } = body;
  if (!Array.isArray(messages) || messages.length === 0) {
    return "Campo 'messages' deve ser um array não vazio.";
  }
  for (const m of messages) {
    if (!m || typeof m !== "object") return "Mensagem inválida.";
    if (m.role !== "user" && m.role !== "assistant") {
      return "Cada mensagem precisa de role 'user' ou 'assistant'.";
    }
    if (typeof m.text !== "string") return "Campo 'text' deve ser string.";
    const hasMedia = Array.isArray(m.media) && m.media.length > 0;
    if (!m.text.trim() && !hasMedia) {
      return "Cada mensagem precisa de texto ou mídia.";
    }
    if (hasMedia) {
      for (const item of m.media) {
        if (!item || typeof item !== "object") return "Mídia inválida.";
        if (item.type !== "audio" && item.type !== "image") {
          return "Tipo de mídia deve ser 'audio' ou 'image'.";
        }
        if (typeof item.dataUrl !== "string" || !item.dataUrl.startsWith("data:")) {
          return "Mídia precisa de dataUrl válida.";
        }
      }
    }
  }
  if (tone && !profiles[tone]) {
    return `Tom '${tone}' não reconhecido.`;
  }
  return null;
}

export default async function generateReplyRoute(req, res) {
  const error = validatePayload(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const {
    contactName = null,
    messages,
    tone = "profissional",
    instructions = "",
    forcedStage = null,
  } = req.body;

  try {
    const enrichedMessages = await enrichMessagesWithMedia(messages);
    const picks = loadRecentPicks(30);
    const result = await generateSuggestions({
      contactName,
      messages: enrichedMessages,
      tone,
      instructions,
      forcedStage,
      picks,
    });
    res.json(result);
  } catch (err) {
    console.error("[generate-reply]", err);
    const friendly =
      err?.status === 401
        ? "Chave da OpenAI inválida. Verifique OPENAI_API_KEY."
        : err?.status === 429
        ? "Limite de requisições atingido. Tente novamente em instantes."
        : "Não foi possível gerar sugestões agora.";
    res.status(502).json({ error: friendly });
  }
}
