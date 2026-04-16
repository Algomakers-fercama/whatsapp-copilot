import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Armazenamento simples de "picks" (sugestões que o usuário copiou).
// JSONL append-only: barato, à prova de corrupção parcial, fácil de inspecionar.
// Se um dia crescer muito, troca por SQLite sem tocar no resto do código.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../../data");
const PICKS_FILE = path.join(DATA_DIR, "picks.jsonl");

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function appendPick(record) {
  ensureDir();
  const line =
    JSON.stringify({ ts: new Date().toISOString(), ...record }) + "\n";
  fs.appendFileSync(PICKS_FILE, line, "utf8");
}

export function loadRecentPicks(limit = 30) {
  if (!fs.existsSync(PICKS_FILE)) return [];
  const content = fs.readFileSync(PICKS_FILE, "utf8");
  const lines = content.trim().split("\n").filter(Boolean);
  const out = [];
  for (let i = lines.length - 1; i >= 0 && out.length < limit; i--) {
    try {
      out.push(JSON.parse(lines[i]));
    } catch {
      // ignora linha corrompida
    }
  }
  return out.reverse(); // ordem cronológica
}
