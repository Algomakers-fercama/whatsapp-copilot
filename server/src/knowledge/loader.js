import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KNOWLEDGE_ROOT = path.resolve(__dirname, "../../knowledge");

// Carrega e concatena os arquivos de uma pasta de knowledge em uma única string.
// Cacheado em memória: lido uma vez no primeiro uso e reutilizado.
// Como o conteúdo é estável, a OpenAI também faz cache implícito desse
// prefixo do prompt (prompt caching), reduzindo custo e latência.

const cache = new Map();

export function loadKnowledge(folder) {
  if (cache.has(folder)) return cache.get(folder);

  const dir = path.join(KNOWLEDGE_ROOT, folder);
  if (!fs.existsSync(dir)) {
    cache.set(folder, "");
    return "";
  }

  const files = fs
    .readdirSync(dir)
    .filter((f) => /\.(md|txt)$/i.test(f))
    .sort();

  const parts = files.map((file) => {
    const content = fs.readFileSync(path.join(dir, file), "utf8");
    return `===== ${file} =====\n${content.trim()}`;
  });

  const joined = parts.join("\n\n");
  cache.set(folder, joined);
  return joined;
}
