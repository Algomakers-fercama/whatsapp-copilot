# WhatsApp Copilot

Extensao Chrome open-source que atua como **copiloto de respostas com IA** para o WhatsApp Web.
Le o contexto da conversa (texto, audio, imagem), envia para um backend proprio e devolve
3 sugestoes de resposta. **Voce copia e cola manualmente** — nada e enviado automaticamente.

> Foco: produtividade e seguranca. Sem automacao de envio, sem scraping do ChatGPT,
> sem burlar autenticacao.

## Features

- **Perfis de tom** configuráveis (profissional, amigavel, vendedor, suporte, curto e direto)
- **Knowledge base customizavel** — crie seu proprio assistente/persona com system prompt + arquivos de referencia
- **Deteccao de etapa** — para scripts de vendas, o copiloto identifica em qual etapa a conversa esta e sugere a proxima mensagem adequada
- **Forca etapa manual** — dropdown pra voce forcar a etapa se a deteccao automatica errar
- **Aprendizado por feedback** — registra quais sugestoes voce copia e usa como referencia de estilo nas proximas geracoes
- **Audio** — extrai voice notes e transcreve com Whisper antes de gerar sugestoes
- **Imagem** — extrai fotos enviadas e descreve o conteudo com modelo de visao
- **Cache de midia** — mesma midia nunca e processada duas vezes (TTL 30min)

---

## Arquitetura

```
┌────────────────────┐     chrome.runtime     ┌──────────────────┐     HTTPS     ┌──────────────┐
│  content.js (WA)   │  ───────────────────▶  │  background.js   │  ──────────▶  │  server/     │
│  - injeta painel   │                        │  - faz fetch     │               │  Express     │
│  - le DOM + midia  │  ◀───────────────────  │  - CORS-safe     │  ◀──────────  │  + OpenAI    │
└────────────────────┘                        └──────────────────┘               └──────────────┘
```

- **`extension/content.js`** — injeta o painel flutuante no WhatsApp Web, extrai
  mensagens visiveis (texto, audio, imagens) e envia o payload ao background.
- **`extension/background.js`** — service worker MV3 que faz a chamada HTTP ao backend.
  Centralizar o fetch aqui evita CORS e isola a chave/URL do backend.
- **`server/`** — Express + OpenAI SDK oficial. A `OPENAI_API_KEY` vive **apenas** no
  servidor. A extensao nunca ve o segredo.

### Por que nao usar a API Assistants ou "GPTs" do ChatGPT?

- A **API Assistants** da OpenAI esta em deprecacao em favor da Responses API, tem
  estado do lado da OpenAI (threads, runs) e custa mais por chamada.
- Os **"GPTs" do chat.openai.com** nao tem API publica estavel. Integrar via scraping
  quebraria a robustez e violaria ToS.

A escolha foi **chat completions + perfis declarativos** em `server/src/prompts/profiles.js`.
Cada tom e um "assistente" configuravel definido como `{ system, temperature }`.
Adicionar um novo perfil = adicionar uma entrada no objeto. Migrar para Responses
API depois = trocar so `openaiClient.js`.

### Knowledge base

A pasta `server/knowledge/` e **gitignored** — cada usuario cria a sua com seus
proprios prompts, scripts de venda e documentos de referencia. Veja
[`server/knowledge/README.md`](server/knowledge/README.md) para instrucoes de como
montar a sua.

Um perfil com knowledge carrega todos os `.md`/`.txt` da subpasta, concatena ao
system prompt e aproveita **prompt caching implicito** da OpenAI (so a primeira
chamada paga latencia/custo completo).

---

## Instalacao

### 1. Backend

```bash
cd server
npm install
cp .env.example .env
```

Edite `.env`:
- `OPENAI_API_KEY` — obrigatorio (gere em https://platform.openai.com/api-keys)
- `OPENAI_MODEL` — modelo de chat (default: `gpt-5.4-mini`)
- `USER_NAME` — seu nome (aparece nos prompts)

```bash
npm run dev
```

Backend sobe em `http://localhost:3000`. Teste rapido:
```bash
curl http://localhost:3000/health
```

### 2. Knowledge base (opcional)

Crie sua persona em `server/knowledge/sua_persona/`. Veja
[`server/knowledge/README.md`](server/knowledge/README.md) para detalhes.

### 3. Extensao (modo desenvolvedor)

1. Abra `chrome://extensions`
2. Ative **Modo do desenvolvedor** (canto superior direito)
3. Clique em **Carregar sem compactacao**
4. Selecione a pasta `extension/` deste projeto
5. Abra [https://web.whatsapp.com](https://web.whatsapp.com) e faca login
6. Abra qualquer conversa — o card **Copilot** aparece no canto inferior direito

### 4. Uso

1. Escolha o **tom** (ou seu perfil customizado)
2. Escolha a **etapa do script** (auto ou forcada)
3. Opcionalmente escreva uma **instrucao extra** ("seja mais firme", "tente fechar", etc.)
4. Clique em **Gerar 3 sugestoes**
5. O copiloto le texto + audio + imagens da conversa
6. Badge verde mostra a etapa detectada e o motivo
7. Clique em **Copiar** na sugestao desejada
8. Cole manualmente no campo de mensagem do WhatsApp
9. O sistema aprende da sua escolha para melhorar as proximas sugestoes

---

## Formato dos dados

Mensagens:
```ts
type Message = {
  role: "user" | "assistant"; // user = contato, assistant = EU
  text: string;
  media?: Array<{ type: "audio" | "image"; dataUrl: string }>;
};
```

Payload enviado ao backend:
```ts
type Payload = {
  contactName: string | null;
  messages: Message[];
  tone: string;         // ID do perfil
  instructions: string;
  forcedStage: string | null;
};
```

Resposta:
```ts
type Response = {
  detected_stage: string;     // "4. Autoridade implicita"
  stage_reasoning: string;    // "Lead validou o diagnostico e perguntou como voce trabalha"
  suggestions: string[];      // 3 sugestoes
};
```

---

## Limitacoes conhecidas

1. **Seletores do WhatsApp Web sao frageis.** O WA nao tem API publica; usamos
   classes CSS com fallback para `data-testid`. Quando o WA mudar o DOM,
   ajuste `SELECTORS` no topo de `extension/content.js`.
2. **So le mensagens visiveis.** Se o historico nao estiver carregado, role para cima.
3. **Audio depende de auto-click silencioso.** O content script clica programaticamente
   no play, muta e pausa pra capturar o blob. Se o WhatsApp mudar o botao, ajuste
   `SELECTORS.audioPlayButton`.
4. **Imagens sao thumbnails.** A resolucao pode ser menor que a original.
5. **Sem suporte a video** (roadmap — requer ffmpeg no backend).
6. **Sem i18n.** UI e prompts estao em PT-BR.
7. **Backend em localhost.** Para uso remoto, hospede e atualize `DEFAULT_BACKEND`
   em `extension/background.js` ou via `chrome.storage.local`.
8. **Sem autenticacao no backend.** Adicione auth antes de expor publicamente.

---

## Estrutura do projeto

```
whatsapp-copilot/
├── README.md
├── CONTRIBUTING.md
├── LICENSE
├── .gitignore
├── extension/
│   ├── manifest.json
│   ├── background.js
│   ├── content.js
│   └── panel.css
└── server/
    ├── package.json
    ├── .env.example
    ├── README.md
    ├── knowledge/
    │   └── README.md           # instrucoes para criar sua knowledge base
    └── src/
        ├── index.js
        ├── knowledge/loader.js
        ├── media/
        │   ├── cache.js        # cache em memoria por hash
        │   ├── process.js      # orquestrador de midia
        │   ├── vision.js       # descricao de imagem
        │   └── whisper.js      # transcricao de audio
        ├── routes/
        │   ├── generateReply.js
        │   └── recordPick.js
        ├── services/
        │   ├── client.js       # OpenAI client compartilhado
        │   └── openaiClient.js
        ├── storage/
        │   └── picks.js        # JSONL de picks para aprendizado
        └── prompts/
            ├── profiles.js
            └── buildPrompt.js
```

---

## Contribuindo

Veja [CONTRIBUTING.md](CONTRIBUTING.md).

## Licenca

MIT. Veja [LICENSE](LICENSE).
