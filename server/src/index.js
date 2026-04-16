import "dotenv/config";
import express from "express";
import cors from "cors";
import generateReplyRoute from "./routes/generateReply.js";
import recordPickRoute from "./routes/recordPick.js";

const app = express();

// Body aumentado para acomodar áudio/imagem base64 em payloads com mídia.
app.use(express.json({ limit: "20mb" }));
app.use(
  cors({
    origin: process.env.CORS_ORIGIN?.split(",") || "*",
  })
);

app.get("/health", (_req, res) => res.json({ ok: true }));
app.post("/generate-reply", generateReplyRoute);
app.post("/record-pick", recordPickRoute);

app.use((err, _req, res, _next) => {
  console.error("[unhandled]", err);
  res.status(500).json({ error: "Erro interno no servidor." });
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`WhatsApp Copilot server rodando em http://localhost:${port}`);
});
