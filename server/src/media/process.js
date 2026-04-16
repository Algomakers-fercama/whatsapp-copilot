import { transcribeAudio } from "./whisper.js";
import { describeImage } from "./vision.js";

// Orquestrador: recebe a lista de mensagens do WhatsApp (já com media opcional)
// e devolve uma lista em que o `text` de cada mensagem está ENRIQUECIDO com
// transcrições/descrições inline. A estrutura de entrada fica compatível com
// o resto do pipeline (buildPrompt continua tratando só `text`).
//
// Formato de entrada para cada item de media:
//   { type: "audio" | "image", dataUrl: "data:...;base64,..." }
//
// Resolução em paralelo para reduzir latência. Falhas individuais não
// derrubam o batch — o item vira "[áudio: erro]" / "[imagem: erro]".

async function resolveMedia(item) {
  try {
    if (item.type === "audio") {
      const text = await transcribeAudio(item.dataUrl);
      return `[áudio: "${text}"]`;
    }
    if (item.type === "image") {
      const text = await describeImage(item.dataUrl);
      return `[imagem: ${text}]`;
    }
    return `[mídia desconhecida]`;
  } catch (err) {
    console.warn(`[media] falha ao processar ${item.type}:`, err.message);
    return `[${item.type}: falha ao processar]`;
  }
}

export async function enrichMessagesWithMedia(messages) {
  // Coleta todas as mídias de todas as mensagens para processar em paralelo
  const jobs = [];
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (!Array.isArray(m.media) || m.media.length === 0) continue;
    for (let j = 0; j < m.media.length; j++) {
      jobs.push({ msgIdx: i, mediaIdx: j, item: m.media[j] });
    }
  }

  if (jobs.length === 0) return messages;

  const results = await Promise.all(jobs.map((j) => resolveMedia(j.item)));

  // Reconstrói os textos com os blocos de mídia intercalados
  const enriched = messages.map((m) => ({ ...m, _mediaResolved: [] }));
  results.forEach((text, idx) => {
    const { msgIdx } = jobs[idx];
    enriched[msgIdx]._mediaResolved.push(text);
  });

  return enriched.map((m) => {
    const parts = [];
    if (m.text && m.text.trim()) parts.push(m.text.trim());
    if (m._mediaResolved.length > 0) parts.push(...m._mediaResolved);
    return {
      role: m.role,
      text: parts.join(" "),
    };
  });
}
