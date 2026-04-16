import OpenAI from "openai";

// Cliente OpenAI compartilhado entre todos os serviços (chat, vision, whisper).
// Centralizar aqui evita múltiplas instâncias e facilita mock em teste.

export const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export const MODELS = {
  chat: process.env.OPENAI_MODEL || "gpt-5.4-mini",
  vision: process.env.OPENAI_VISION_MODEL || process.env.OPENAI_MODEL || "gpt-5.4-mini",
  transcribe: process.env.OPENAI_TRANSCRIBE_MODEL || "whisper-1",
};
