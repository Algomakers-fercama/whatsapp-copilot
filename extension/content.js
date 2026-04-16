// Content script: injeta o painel flutuante e extrai mensagens do DOM
// do WhatsApp Web. O WhatsApp não expõe API pública, então usamos
// seletores resilientes com múltiplos fallbacks. Quando o WA mudar
// o DOM, ajuste a função readVisibleMessages().

(function () {
  if (window.__wppCopilotInjected) return;
  window.__wppCopilotInjected = true;

  // ---------- Extração de mensagens (camada frágil, isolada) ----------

  const SELECTORS = {
    // Container principal da conversa aberta
    conversationPanel: [
      'div#main',
      'div[data-testid="conversation-panel-wrapper"]',
    ],
    // Cada balão de mensagem
    messageRow: [
      'div.message-in, div.message-out',
      'div[data-testid="msg-container"]',
    ],
    // Texto dentro do balão
    messageText: [
      'span.selectable-text span',
      'span.selectable-text',
      'div.copyable-text span',
    ],
    // Cabeçalho com nome do contato
    contactHeader: [
      'header div[title]',
      'header span[title]',
    ],
    // Botão de play de áudio (precisamos clicar pra forçar o blob aparecer)
    audioPlayButton: [
      'button[aria-label*="Reproduzir" i]',
      'button[aria-label*="Play" i]',
      'span[data-icon="audio-play"]',
      'span[data-icon="ptt-play"]',
    ],
    // Imagem enviada na mensagem (thumbnail que fica no DOM)
    messageImage: [
      'img[src^="blob:"]',
    ],
  };

  function querySelectorFirst(root, selectorList) {
    for (const sel of selectorList) {
      const el = root.querySelector(sel);
      if (el) return el;
    }
    return null;
  }

  function querySelectorAllFirst(root, selectorList) {
    for (const sel of selectorList) {
      const els = root.querySelectorAll(sel);
      if (els.length) return Array.from(els);
    }
    return [];
  }

  function getContactName() {
    const panel = querySelectorFirst(document, SELECTORS.conversationPanel);
    if (!panel) return null;
    const header = querySelectorFirst(panel, SELECTORS.contactHeader);
    if (!header) return null;
    return header.getAttribute("title") || header.textContent?.trim() || null;
  }

  // ---------- Extração de mídia ----------

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error("FileReader falhou"));
      r.readAsDataURL(blob);
    });
  }

  async function fetchBlobUrlAsDataUrl(blobUrl) {
    const res = await fetch(blobUrl);
    const blob = await res.blob();
    return await blobToDataUrl(blob);
  }

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  // Clica silenciosamente no botão de play e espera o <audio> materializar
  // com blob URL. Pausa imediatamente pra não tocar som alto no usuário.
  async function extractAudioFromRow(row) {
    // Path A: <audio> já existe com src preenchido
    let audio = row.querySelector('audio[src^="blob:"]');
    if (audio && audio.src) {
      try {
        return await fetchBlobUrlAsDataUrl(audio.src);
      } catch {
        return null;
      }
    }

    // Path B: forçar carregamento via click no botão de play
    let playBtn = null;
    for (const sel of SELECTORS.audioPlayButton) {
      const el = row.querySelector(sel);
      if (el) {
        playBtn = el.closest("button, [role='button']") || el;
        break;
      }
    }
    if (!playBtn) return null;

    // Muta qualquer áudio existente pra evitar som enquanto carrega
    row.querySelectorAll("audio").forEach((a) => {
      a.muted = true;
      a.volume = 0;
    });

    playBtn.click();

    // Aguarda até 2s pelo <audio> aparecer com blob
    for (let i = 0; i < 20; i++) {
      await sleep(100);
      audio = row.querySelector('audio[src^="blob:"]');
      if (audio && audio.src) {
        audio.muted = true;
        audio.volume = 0;
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {}
        try {
          return await fetchBlobUrlAsDataUrl(audio.src);
        } catch {
          return null;
        }
      }
    }
    return null;
  }

  async function extractImagesFromRow(row) {
    const imgs = Array.from(
      row.querySelectorAll('img[src^="blob:"]')
    ).filter((img) => {
      // Ignora thumbs de contact/avatar (geralmente pequenos e redondos)
      const w = img.naturalWidth || img.width || 0;
      const h = img.naturalHeight || img.height || 0;
      return w >= 100 && h >= 100;
    });

    const results = [];
    for (const img of imgs) {
      try {
        const dataUrl = await fetchBlobUrlAsDataUrl(img.src);
        results.push(dataUrl);
      } catch {
        // ignora imagem que falhou
      }
    }
    return results;
  }

  async function readVisibleMessages(limit = 15) {
    const panel = querySelectorFirst(document, SELECTORS.conversationPanel);
    if (!panel) return [];

    const rows = querySelectorAllFirst(panel, SELECTORS.messageRow);
    const recentRows = rows.slice(-limit);
    const messages = [];

    for (const row of recentRows) {
      const isOut = row.classList.contains("message-out");
      const role = isOut ? "assistant" : "user";

      const textEl = querySelectorFirst(row, SELECTORS.messageText);
      const text = textEl?.textContent?.trim() || "";

      const media = [];

      // Áudio (voice note)
      const audioData = await extractAudioFromRow(row);
      if (audioData) media.push({ type: "audio", dataUrl: audioData });

      // Imagens
      const images = await extractImagesFromRow(row);
      for (const dataUrl of images) {
        media.push({ type: "image", dataUrl });
      }

      if (!text && media.length === 0) continue;

      messages.push({ role, text, media });
    }

    return messages;
  }

  // ---------- Painel flutuante ----------

  const TONES = [
    { id: "doug_vendas", label: "Doug — Vendas" },
    { id: "profissional", label: "Profissional" },
    { id: "amigavel", label: "Amigável" },
    { id: "vendedor", label: "Vendedor" },
    { id: "suporte", label: "Suporte" },
    { id: "curto", label: "Curto e direto" },
  ];

  const STAGES = [
    { id: "", label: "Auto (detecta)" },
    { id: "1. Quebra de padrão", label: "1. Quebra de padrão" },
    { id: "2. Diagnóstico", label: "2. Diagnóstico" },
    { id: "3. Amplificação da dor", label: "3. Amplificação da dor" },
    { id: "4. Autoridade implícita", label: "4. Autoridade implícita" },
    { id: "5. Ponte para solução", label: "5. Ponte para solução" },
    { id: "6. Oferta", label: "6. Oferta" },
    { id: "7. Fechamento", label: "7. Fechamento" },
    { id: "8. Tratamento de objeção", label: "8. Tratamento de objeção" },
  ];

  function createPanel() {
    const root = document.createElement("div");
    root.id = "wpp-copilot-root";
    root.innerHTML = `
      <div class="wpc-card" role="dialog" aria-label="WhatsApp Copilot">
        <div class="wpc-header">
          <span class="wpc-title">Copilot</span>
          <div class="wpc-header-actions">
            <button class="wpc-btn-icon" data-action="minimize" title="Minimizar">—</button>
          </div>
        </div>
        <div class="wpc-body">
          <label class="wpc-label">Tom</label>
          <select class="wpc-select" data-field="tone">
            ${TONES.map(
              (t) => `<option value="${t.id}">${t.label}</option>`
            ).join("")}
          </select>

          <label class="wpc-label">Etapa do script</label>
          <select class="wpc-select" data-field="stage">
            ${STAGES.map(
              (s) => `<option value="${s.id}">${s.label}</option>`
            ).join("")}
          </select>

          <label class="wpc-label">Instrução extra (opcional)</label>
          <textarea class="wpc-textarea" data-field="instructions"
            placeholder="Ex.: seja empático, tente fechar a venda..."></textarea>

          <button class="wpc-btn-primary" data-action="generate">
            Gerar 3 sugestões
          </button>

          <div class="wpc-status" data-field="status"></div>
          <div class="wpc-stage-badge" data-field="stage-badge" hidden></div>
          <div class="wpc-suggestions" data-field="suggestions"></div>
        </div>
      </div>
    `;
    document.body.appendChild(root);
    return root;
  }

  function renderSuggestions(container, suggestions, meta) {
    container.innerHTML = "";
    suggestions.forEach((text, idx) => {
      const item = document.createElement("div");
      item.className = "wpc-suggestion";
      item.innerHTML = `
        <div class="wpc-suggestion-text"></div>
        <button class="wpc-btn-copy" data-idx="${idx}">Copiar</button>
      `;
      item.querySelector(".wpc-suggestion-text").textContent = text;
      item.querySelector(".wpc-btn-copy").addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(text);
          const btn = item.querySelector(".wpc-btn-copy");
          const old = btn.textContent;
          btn.textContent = "Copiado!";
          setTimeout(() => (btn.textContent = old), 1200);

          // Registra o pick para aprendizado. Best-effort, não bloqueia UI.
          chrome.runtime.sendMessage({
            type: "RECORD_PICK",
            payload: {
              contact: meta.contact,
              stage: meta.stage,
              context_tail: meta.context_tail,
              chosen: text,
              rejected: suggestions.filter((_, i) => i !== idx),
            },
          });
        } catch {
          setStatus(container.parentElement.querySelector('[data-field="status"]'),
            "Não foi possível copiar. Selecione e copie manualmente.", "error");
        }
      });
      container.appendChild(item);
    });
  }

  function setStatus(el, text, kind = "info") {
    el.textContent = text;
    el.className = `wpc-status wpc-status-${kind}`;
  }

  function renderStageBadge(el, stage, reasoning) {
    if (!stage) {
      el.hidden = true;
      el.innerHTML = "";
      return;
    }
    el.hidden = false;
    el.innerHTML = `
      <div class="wpc-stage-title">📍 ${stage}</div>
      ${reasoning ? `<div class="wpc-stage-reason">${reasoning}</div>` : ""}
    `;
  }

  async function handleGenerate(root) {
    const toneEl = root.querySelector('[data-field="tone"]');
    const stageEl = root.querySelector('[data-field="stage"]');
    const instrEl = root.querySelector('[data-field="instructions"]');
    const statusEl = root.querySelector('[data-field="status"]');
    const badgeEl = root.querySelector('[data-field="stage-badge"]');
    const suggestionsEl = root.querySelector('[data-field="suggestions"]');

    suggestionsEl.innerHTML = "";
    renderStageBadge(badgeEl, null);

    setStatus(statusEl, "Lendo conversa e processando mídia...", "info");
    const messages = await readVisibleMessages();
    if (messages.length === 0) {
      setStatus(statusEl,
        "Nenhuma mensagem detectada. Abra uma conversa e role para carregar o histórico.",
        "error");
      return;
    }

    const mediaCount = messages.reduce(
      (acc, m) => acc + (m.media?.length || 0),
      0
    );

    const payload = {
      contactName: getContactName(),
      messages,
      tone: toneEl.value,
      instructions: instrEl.value?.trim() || "",
      forcedStage: stageEl.value || null,
    };

    setStatus(
      statusEl,
      mediaCount > 0
        ? `Gerando sugestões (${mediaCount} mídia${mediaCount > 1 ? "s" : ""})...`
        : "Gerando sugestões...",
      "info"
    );

    chrome.runtime.sendMessage(
      { type: "GENERATE_REPLY", payload },
      (response) => {
        if (chrome.runtime.lastError) {
          setStatus(statusEl, "Erro de comunicação com a extensão.", "error");
          return;
        }
        if (!response?.ok) {
          setStatus(statusEl,
            `Falha ao gerar: ${response?.error || "erro desconhecido"}`,
            "error");
          return;
        }
        const data = response.data || {};
        const suggestions = data.suggestions || [];
        if (suggestions.length === 0) {
          setStatus(statusEl, "Nenhuma sugestão retornada.", "error");
          return;
        }
        setStatus(statusEl, `${suggestions.length} sugestões geradas.`, "ok");
        renderStageBadge(badgeEl, data.detected_stage, data.stage_reasoning);
        const meta = {
          contact: payload.contactName,
          stage: data.detected_stage || payload.forcedStage || null,
          context_tail: messages.slice(-5).map(
            (m) => `${m.role === "assistant" ? "EU" : "LEAD"}: ${m.text}`
          ),
        };
        renderSuggestions(suggestionsEl, suggestions, meta);
      }
    );
  }

  function wirePanel(root) {
    root.querySelector('[data-action="generate"]').addEventListener("click",
      () => handleGenerate(root));
    root.querySelector('[data-action="minimize"]').addEventListener("click",
      () => root.classList.toggle("wpc-minimized"));
  }

  // ---------- Bootstrap ----------

  function waitForWhatsApp(cb, attempts = 0) {
    const panel = querySelectorFirst(document, SELECTORS.conversationPanel);
    if (panel || attempts > 40) return cb();
    setTimeout(() => waitForWhatsApp(cb, attempts + 1), 500);
  }

  waitForWhatsApp(() => {
    const root = createPanel();
    wirePanel(root);
  });
})();
