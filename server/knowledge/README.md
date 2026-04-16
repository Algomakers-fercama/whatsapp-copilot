# Knowledge Base

This directory is **gitignored** by design. Each user creates their own
knowledge base with their own AI persona, sales scripts, and reference
documents.

## How to set up

1. Create a subfolder for your persona (e.g., `server/knowledge/doug/`)
2. Add `.md` or `.txt` files with your content
3. Reference the folder name in `server/src/prompts/profiles.js`:

```js
my_persona: {
  label: "My Persona",
  temperature: 0.7,
  get system() {
    const knowledge = loadKnowledge("my_persona_folder");
    return [
      "You are my custom sales copilot...",
      knowledge,
    ].join("\n");
  },
},
```

4. Add the persona ID to the `TONES` array in `extension/content.js`
5. Restart the server — the loader reads files once and caches in memory

## File format

Any `.md` or `.txt` file in the subfolder will be loaded and concatenated
(sorted alphabetically by filename). Use filenames with numeric prefixes
if ordering matters (e.g., `01_core.md`, `02_playbook.md`).

## Example structure

```
server/knowledge/
  my_persona/
    01_system_prompt.md    # Core personality and rules
    02_sales_script.md     # Sales methodology steps
    03_product_info.md     # Product/offer details
    04_objections.md       # Common objections and responses
```

## Size considerations

The entire knowledge base is injected into the system prompt. With
`gpt-5.4-mini` (128k context), you can use up to ~60k tokens (~240KB)
of knowledge comfortably. OpenAI applies implicit prompt caching, so
only the first call per session pays full latency.
