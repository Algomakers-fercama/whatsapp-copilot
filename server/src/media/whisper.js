import { toFile } from "openai";
import { openai, MODELS } from "../services/client.js";
import { hashDataUrl, getCached, setCached } from "./cache.js";

// Transcreve um áudio enviado como data URL (data:audio/ogg;base64,...).
// Usa Whisper (configurável via OPENAI_TRANSCRIBE_MODEL).
// Cache por hash do conteúdo: mesma mídia nunca é transcrita duas vezes.

function parseDataUrl(dataUrl) {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  return { mimeType: match[1], buffer: Buffer.from(match[2], "base64") };
}

function mimeToExt(mime) {
  if (!mime) return "ogg";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("mpeg") || mime.includes("mp3")) return "mp3";
  if (mime.includes("mp4") || mime.includes("m4a")) return "m4a";
  if (mime.includes("webm")) return "webm";
  if (mime.includes("wav")) return "wav";
  return "ogg";
}

export async function transcribeAudio(dataUrl) {
  const key = `audio:${hashDataUrl(dataUrl)}`;
  const cached = getCached(key);
  if (cached) return cached;

  const parsed = parseDataUrl(dataUrl);
  if (!parsed) throw new Error("Data URL de áudio inválida.");

  const ext = mimeToExt(parsed.mimeType);
  const file = await toFile(parsed.buffer, `audio.${ext}`, {
    type: parsed.mimeType,
  });

  const result = await openai.audio.transcriptions.create({
    file,
    model: MODELS.transcribe,
  });

  const text = (result?.text || "").trim() || "[áudio sem fala detectável]";
  setCached(key, text);
  return text;
}
