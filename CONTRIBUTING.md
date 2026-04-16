# Contribuindo

Obrigado por considerar contribuir! Este projeto aceita PRs da comunidade
desde que sigam as diretrizes abaixo.

## Processo

1. Fork o repositorio
2. Crie uma branch (`git checkout -b feat/minha-feature`)
3. Faça suas mudanças com commits claros
4. Garanta que o server sobe sem erros (`cd server && npm run dev`)
5. Garanta que a extensao carrega sem erros em `chrome://extensions`
6. Abra um PR descrevendo **o que**, **por que** e **como testar**

## Regras

- **Sem segredos no codigo.** API keys, tokens, dados pessoais = nunca commitados.
- **Sem dependencias desnecessarias.** Justifique qualquer `npm install` novo.
- **Sem automacao de envio.** Este projeto e um copiloto, nao um bot. PRs que
  automatizem envio de mensagens no WhatsApp serao rejeitados.
- **Sem scraping do ChatGPT.** A arquitetura usa API oficial da OpenAI com
  perfis declarativos. PRs que dependam de automacao do site chatgpt.com
  serao rejeitados.
- **Codigo simples.** Funcoes pequenas, nomes claros, sem overengineering.
  Comentarios so onde o codigo nao fala por si.
- **PT-BR ou EN.** Ambos sao aceitos. Mantenha consistencia dentro do
  mesmo arquivo.

## Knowledge base

A pasta `server/knowledge/` e gitignored por design — cada usuario cria
a sua com seus proprios prompts e dados. Nao proponha knowledge files
no repo publico.

## Issues

Use issues para:
- Reportar bugs (com passos pra reproduzir)
- Sugerir features (com caso de uso concreto)
- Reportar seletores do WhatsApp Web que quebraram (com screenshot do DOM)

## Seguranca

Se encontrar uma vulnerabilidade, **nao abra issue publica**. Envie para
o email listado no perfil do maintainer.
