import { appendPick } from "../storage/picks.js";

export default function recordPickRoute(req, res) {
  const body = req.body || {};
  if (typeof body.chosen !== "string" || !body.chosen.trim()) {
    return res.status(400).json({ error: "Campo 'chosen' é obrigatório." });
  }

  appendPick({
    contact: body.contact || null,
    stage: typeof body.stage === "string" ? body.stage : null,
    context_tail: Array.isArray(body.context_tail)
      ? body.context_tail.slice(-5).filter((s) => typeof s === "string")
      : [],
    chosen: body.chosen.trim(),
    rejected: Array.isArray(body.rejected)
      ? body.rejected
          .filter((s) => typeof s === "string" && s.trim())
          .slice(0, 2)
      : [],
  });

  res.json({ ok: true });
}
