import crypto from "node:crypto";

// Cache em memória por hash do conteúdo. Evita re-transcrever/re-descrever
// a mesma mídia em gerações consecutivas (o usuário clica "Gerar" várias
// vezes na mesma conversa enquanto decide qual resposta usar).
//
// Estratégia simples: Map com TTL. Se crescer demais, adiciona LRU.

const TTL_MS = 30 * 60 * 1000; // 30 min
const store = new Map();

export function hashDataUrl(dataUrl) {
  // Hash só do payload base64 (depois da vírgula), não do header mime
  const payload = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
  return crypto.createHash("sha256").update(payload).digest("hex").slice(0, 16);
}

export function getCached(key) {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > TTL_MS) {
    store.delete(key);
    return null;
  }
  return entry.value;
}

export function setCached(key, value) {
  store.set(key, { ts: Date.now(), value });
}
