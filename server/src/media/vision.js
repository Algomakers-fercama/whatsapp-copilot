import { openai, MODELS } from "../services/client.js";
import { hashDataUrl, getCached, setCached } from "./cache.js";

// Descreve uma imagem enviada como data URL (data:image/jpeg;base64,...).
// Usa o modelo com capacidade de visão (configurável via OPENAI_VISION_MODEL).
// Cache por hash — mesma imagem nunca é descrita duas vezes.

const PROMPT = [
  "Descreva em 1-2 frases curtas o que aparece nesta imagem enviada por um",
  "lead num chat de WhatsApp de vendas. Foque no conteúdo relevante para",
  "contexto comercial: produto, preço, print de tela, documento, comprovante,",
  "reclamação visual, etc. Responda em português do Brasil, tom factual.",
  "Se for meme, selfie ou imagem sem relevância comercial, diga isso em",
  "uma frase.",
].join(" ");

export async function describeImage(dataUrl) {
  const key = `image:${hashDataUrl(dataUrl)}`;
  const cached = getCached(key);
  if (cached) return cached;

  const resp = await openai.chat.completions.create({
    model: MODELS.vision,
    temperature: 0.2,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: PROMPT },
          { type: "image_url", image_url: { url: dataUrl } },
        ],
      },
    ],
  });

  const text =
    (resp.choices?.[0]?.message?.content || "").trim() ||
    "[imagem sem descrição]";
  setCached(key, text);
  return text;
}
