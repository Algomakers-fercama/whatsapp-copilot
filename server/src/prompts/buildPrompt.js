import { profiles } from "./profiles.js";

const USER = process.env.USER_NAME || "o vendedor";

// Monta as mensagens enviadas ao chat completions.
// Convertemos o histórico do WhatsApp em um bloco de contexto dentro
// de uma única mensagem 'user' para que o modelo trate como material
// de referência, não como conversa própria.
//
// Picks (mensagens que o usuário escolheu antes) vão na USER message,
// não na system — assim o system prompt do Doug continua estável e
// elegível para prompt caching da OpenAI.

function buildStyleReference(picks, currentStage) {
  if (!picks || picks.length === 0) return "";

  // Prioriza picks da mesma etapa; se tiver poucos, mistura todos.
  const sameStage = currentStage
    ? picks.filter((p) => p.stage === currentStage)
    : [];
  const pool = sameStage.length >= 3 ? sameStage : picks;
  const recent = pool.slice(-12);

  const chosenLines = recent.map(
    (p) => `- [${p.stage || "?"}] "${p.chosen.replace(/"/g, '\\"')}"`
  );

  const rejectedFlat = recent.flatMap((p) =>
    (p.rejected || []).map((r) => `- "${r.replace(/"/g, '\\"')}"`)
  );

  const lines = [
    `## REFERÊNCIA DE ESTILO — mensagens que ${USER} JÁ escolheu antes`,
    "",
    `As mensagens abaixo foram copiadas pelo ${USER} em conversas anteriores.`,
    "Elas são o sinal mais forte da voz real que ele usa: tom, vocabulário,",
    "tamanho, nível de dureza. USE-AS como referência de padrão — NÃO copie",
    "literal, capture a assinatura:",
    "",
    ...chosenLines,
  ];

  if (rejectedFlat.length > 0) {
    lines.push(
      "",
      "Formulações que ele REJEITOU em situações similares — evite padrões parecidos:",
      ...rejectedFlat.slice(-8)
    );
  }

  return lines.join("\n");
}

export function buildChatMessages({
  contactName,
  messages,
  tone,
  instructions,
  forcedStage,
  picks = [],
}) {
  const profile = profiles[tone] || profiles.profissional;

  const history = messages
    .map((m) => {
      const who = m.role === "assistant" ? "EU" : contactName || "CONTATO";
      return `${who}: ${m.text}`;
    })
    .join("\n");

  const styleRef = buildStyleReference(picks, forcedStage);

  const userBlock = [
    contactName ? `Conversa com: ${contactName}` : "Conversa com um contato.",
    "",
    "Histórico recente (do mais antigo ao mais recente):",
    history,
    "",
    instructions
      ? `Instrução adicional do ${USER} para esta resposta: ${instructions}`
      : "Sem instrução adicional.",
    "",
    forcedStage
      ? `ETAPA FORÇADA: ${forcedStage}. Use exatamente esta etapa no detected_stage, ignore sua inferência automática e gere as 3 sugestões para esta etapa.`
      : "Detecte a etapa automaticamente a partir do histórico.",
    styleRef ? "\n" + styleRef : "",
    "",
    "Gere EXATAMENTE 3 sugestões de próxima mensagem que EU (${USER}) possa",
    "copiar e colar agora neste chat.",
  ]
    .filter((l) => l !== "")
    .join("\n");

  return {
    system: profile.system,
    user: userBlock,
    temperature: profile.temperature,
  };
}
