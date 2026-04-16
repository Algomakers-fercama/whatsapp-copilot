// Service worker: intermedeia content script e backend.
// Centraliza fetch aqui pra evitar CORS e isolar a URL do backend.

const DEFAULT_BACKEND = "http://localhost:3000";

async function getBackendUrl() {
  const { backendUrl } = await chrome.storage.local.get("backendUrl");
  return backendUrl || DEFAULT_BACKEND;
}

async function postJson(pathname, payload) {
  const backendUrl = await getBackendUrl();
  const res = await fetch(`${backendUrl}${pathname}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Backend ${res.status}: ${errText || res.statusText}`);
  }
  return res.json();
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "GENERATE_REPLY") {
    (async () => {
      try {
        const data = await postJson("/generate-reply", message.payload);
        sendResponse({ ok: true, data });
      } catch (err) {
        sendResponse({ ok: false, error: err.message || "Erro desconhecido" });
      }
    })();
    return true;
  }

  if (message?.type === "RECORD_PICK") {
    (async () => {
      try {
        await postJson("/record-pick", message.payload);
        sendResponse({ ok: true });
      } catch (err) {
        // Pick é best-effort — falha não bloqueia o fluxo do usuário.
        console.warn("[RECORD_PICK] falhou:", err.message);
        sendResponse({ ok: false, error: err.message });
      }
    })();
    return true;
  }

  return false;
});
