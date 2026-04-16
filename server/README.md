# WhatsApp Copilot — Server

Backend Express que recebe o contexto da conversa e devolve 3 sugestões geradas pela OpenAI.

## Rodar localmente

```bash
cd server
npm install
cp .env.example .env
# edite .env e coloque sua OPENAI_API_KEY
npm run dev
```

O servidor sobe em `http://localhost:3000`.

## Endpoint

### `POST /generate-reply`

Body:
```json
{
  "contactName": "Fulano",
  "messages": [
    { "role": "user", "text": "oi, tudo bem?" },
    { "role": "assistant", "text": "oi! tudo e contigo?" },
    { "role": "user", "text": "me manda o orçamento por favor" }
  ],
  "tone": "vendedor",
  "instructions": "tente fechar a venda"
}
```

Response:
```json
{ "suggestions": ["...", "...", "..."] }
```

Convenção de `role`:
- `user` = mensagem do contato (o outro lado)
- `assistant` = mensagem que EU enviei

## Estrutura

```
src/
  index.js              # bootstrap do Express
  routes/generateReply.js  # validação + orquestração
  services/openaiClient.js # chamada à OpenAI + parsing
  prompts/
    profiles.js         # perfis (tons) como system prompts
    buildPrompt.js      # montagem das mensagens do chat
```

## Decisão: perfis em código, não OpenAI Assistants

Ver `src/prompts/profiles.js` para o raciocínio. Resumo: usamos chat
completions com system prompts configuráveis. Adicionar um novo perfil
de copiloto = nova entrada em `profiles.js`. Sem estado remoto, sem
acoplamento à API Assistants (que está em deprecação em favor da
Responses API).
