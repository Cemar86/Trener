/* Vygeneruje docs/AI_TOOLS.md a docs/SYSTEM_PROMPT.md z jediného zdroja pravdy (js/tools.js, js/prompt.js).
   Použitie: node scripts/gen-docs.js */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const { TRAINER_TOOLS, CONFIRM_ACTIONS } = require(path.join(root, 'js', 'tools.js'));
const { TRAINER_SYSTEM_PROMPT } = require(path.join(root, 'js', 'prompt.js'));

const outDir = path.join(root, 'docs');
fs.mkdirSync(outDir, { recursive: true });

/* ---------------- AI_TOOLS.md ---------------- */
let md = '# AI nástroje (Function Calling) – JSON Schema\n\n';
md += '> Tento súbor je generovaný zo `js/tools.js` príkazom `node scripts/gen-docs.js`. Neupravuj ho ručne.\n\n';
md += 'Aplikácia definuje **' + TRAINER_TOOLS.length + ' nástrojov**, ktorými AI tréner číta a mení stav všetkých modulov. '
    + 'Rovnaké schémy sa posielajú providerom v natívnom formáte: OpenAI/OpenRouter `tools[].function`, Anthropic `tools[].input_schema`, Gemini `tools[].functionDeclarations[].parameters`.\n\n';
md += '## Ako to funguje\n\n';
md += '1. Model dostane systémový prompt + skomprimovaný kontext (`T.buildContext()`) a zoznam nástrojov.\n';
md += '2. Pri požiadavke na zmenu vráti `tool_calls` / `tool_use` / `functionCall`. Agentný loop (`js/ai.js`) ho spracuje.\n';
md += '3. Akcie v zozname „vyžaduje potvrdenie“ sa zobrazia ako karta **Povoliť / Zamietnuť** (pokiaľ používateľ v Nastaveniach nezapne automatické schvaľovanie). Ostatné akcie sa vykonajú hneď.\n';
md += '4. Výsledok (`{ok, summary, data}`) sa vloží ako `tool` správa a model pokračuje, kým nedá finálnu odpoveď (max 8 kôl).\n\n';
md += '## Akcie vyžadujúce potvrdenie\n\n';
md += Array.from(CONFIRM_ACTIONS).map((a) => '- `' + a + '`').join('\n') + '\n\n';
md += '## Prehľad nástrojov\n\n';
md += '| Nástroj | Popis |\n|---|---|\n';
TRAINER_TOOLS.forEach((t) => { md += '| `' + t.name + '` | ' + t.description.replace(/\|/g, '\\|').replace(/\n/g, ' ') + ' |\n'; });
md += '\n## Schémy\n\n';
TRAINER_TOOLS.forEach((t) => {
  md += '### `' + t.name + '`\n\n' + t.description + '\n\n```json\n' + JSON.stringify({ name: t.name, description: t.description, parameters: t.parameters }, null, 2) + '\n```\n\n';
});
fs.writeFileSync(path.join(outDir, 'AI_TOOLS.md'), md, 'utf8');

/* ---------------- SYSTEM_PROMPT.md ---------------- */
const sp = '# Systémový prompt AI Trénera\n\n> Generované zo `js/prompt.js` príkazom `node scripts/gen-docs.js`.\n\n' +
  'Prompt sa posiela ako `system` (OpenAI/Anthropic) alebo `systemInstruction` (Gemini). Druhá časť správy je vždy dynamický kontext aplikácie (`T.buildContext()`), ktorý obsahuje dnešný dátum, profil, pripravenosť, ACWR, zdravie za 7 dní, aktuálny týždeň plánu, tempa, izometrické cviky, návyky a najbližšie udalosti.\n\n' +
  '```text\n' + TRAINER_SYSTEM_PROMPT + '\n```\n';
fs.writeFileSync(path.join(outDir, 'SYSTEM_PROMPT.md'), sp, 'utf8');
console.log('docs generated:', TRAINER_TOOLS.length, 'tools,', md.length, 'chars AI_TOOLS.md,', sp.length, 'chars SYSTEM_PROMPT.md');
