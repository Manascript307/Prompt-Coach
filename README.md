# Prompt Coach

Prompt Coach is a free, open-source Chrome extension (Manifest V3) that helps beginners write clearer, more complete prompts right inside AI chat sites. Instead of rewriting your message for you by default or forcing you into a generic template, it watches as you draft, notices missing details like your goal, audience, format, length, tone, or constraints, and shows short, clickable hints beside the chat send button. Everything runs with your own Gemini API key saved locally in Chrome, with no accounts, analytics, or middleman servers.

## Screenshot / demo

> <img width="1917" height="897" alt="Screenshot 2026-12-23 022407" src="https://github.com/user-attachments/assets/882e07c2-fc63-4f76-a4cf-a244d2731c4d" />

>
> ```md
> ![Prompt Coach helping draft a prompt](docs/preview.png)
> ```

## Install from a release

1. Download the latest release `.zip` from the [Releases](https://github.com/Manascript307/Prompt-Coach/releases) page.
2. Unzip it into a permanent folder on your computer (Chrome reads directly from this folder, so keep it somewhere you will not delete or move).
3. Open `chrome://extensions` in Chrome.
4. Turn on **Developer mode** using the toggle in the top-right corner.
5. Click **Load unpacked** and choose the unzipped folder.

The onboarding tab opens automatically after install. You can also open setup or settings anytime from the extension popup (**Settings**).

### Build from source (optional)

If you cloned the repository instead of downloading a release zip:

```bash
npm install
npm run build
```

Then click **Load unpacked** in `chrome://extensions` and select the generated `dist` folder.

## Get a free Gemini API key

Prompt Coach uses your own Gemini API key (configured for `gemini-3.5-flash-lite` on Gemini's free tier) so there is no subscription or proxy server:

1. Open [Google AI Studio API keys](https://aistudio.google.com/apikey) and sign in with your Google account.
2. Click **Create API key** and copy the key it generates.
3. Paste the key into the **Connect Gemini** onboarding step (or **Settings -> Gemini key**), then click **Test key** to verify it works.

Your key is stored only in `chrome.storage.local` in your browser.

## Supported sites

Prompt Coach works on these 15 AI chat sites. You can enable or disable any site individually in **Settings -> Sites**.

| Site              | Domain                  | Match pattern                     |
| ----------------- | ----------------------- | --------------------------------- |
| ChatGPT           | `chatgpt.com`           | `https://chatgpt.com/*`           |
| Claude            | `claude.ai`             | `https://claude.ai/*`             |
| Gemini            | `gemini.google.com`     | `https://gemini.google.com/*`     |
| Google AI Studio  | `aistudio.google.com`   | `https://aistudio.google.com/*`   |
| Microsoft Copilot | `copilot.microsoft.com` | `https://copilot.microsoft.com/*` |
| Perplexity        | `www.perplexity.ai`     | `https://www.perplexity.ai/*`     |
| Grok              | `grok.com`              | `https://grok.com/*`              |
| DeepSeek          | `chat.deepseek.com`     | `https://chat.deepseek.com/*`     |
| Mistral Le Chat   | `chat.mistral.ai`       | `https://chat.mistral.ai/*`       |
| Meta AI           | `www.meta.ai`           | `https://www.meta.ai/*`           |
| Poe               | `poe.com`               | `https://poe.com/*`               |
| You.com           | `you.com`               | `https://you.com/*`               |
| Kimi              | `www.kimi.com`          | `https://www.kimi.com/*`          |
| Qwen Chat         | `chat.qwen.ai`          | `https://chat.qwen.ai/*`          |
| HuggingChat       | `huggingface.co/chat`   | `https://huggingface.co/chat*`    |

## Keyboard shortcuts

You can view and manage shortcuts in **Settings -> Shortcuts**.

### Browser-wide shortcuts

These Chrome commands work from any supported chat tab. If Chrome or another extension already uses one of these defaults, Chrome leaves it **Not set**; click **Open Chrome shortcut settings** in **Settings -> Shortcuts** (or visit `chrome://extensions/shortcuts`) to set or change them.

| Default shortcut | Command          | Action                                                 |
| ---------------- | ---------------- | ------------------------------------------------------ |
| `Alt+Shift+P`    | `improve_prompt` | Analyze or improve the current prompt                  |
| `Alt+Shift+H`    | `apply_top_hint` | Insert the top available hint into your prompt         |
| `Alt+Shift+M`    | `switch_mode`    | Switch between Coach and Rewrite (`Do it for me`) mode |
| `Alt+Shift+K`    | `toggle_card`    | Show or hide the Prompt Coach card                     |

### On-page card shortcuts

These work **only while the Prompt Coach card is open** on a page, so normal typing and `Enter` to send in chat keep working when the card is closed. You can record custom bindings, reject conflicts, or click **Reset to default** / **Reset all** in **Settings -> Shortcuts**.

| Default key  | Storage key   | Action                                 |
| ------------ | ------------- | -------------------------------------- |
| `Arrow Down` | `nextHint`    | Move highlight to the next hint        |
| `Arrow Up`   | `prevHint`    | Move highlight to the previous hint    |
| `Enter`      | `applyHint`   | Apply the selected or highlighted hint |
| `Alt+1`      | `applyHint1`  | Apply hint 1                           |
| `Alt+2`      | `applyHint2`  | Apply hint 2                           |
| `Alt+3`      | `applyHint3`  | Apply hint 3                           |
| `Esc`        | `dismissCard` | Dismiss the open card or menu          |

## Customize the analysis prompt

All Gemini API request logic lives in [src/background/gemini.ts](src/background/gemini.ts):

1. **Edit the model and system prompt instructions**:
   - Change the `GEMINI_MODEL` constant at the top of [src/background/gemini.ts](src/background/gemini.ts) if you want a different Gemini model.
   - Edit `buildSystemPrompt(mode, level, hintAmount)` in [src/background/gemini.ts](src/background/gemini.ts) (or pull its text lines out into a top-level constant if you prefer) to adjust:
     - **Skill level & hint counts**: `getMaxHints` caps hints (`concise` -> up to 1; `balanced` -> 3 for `new`, 2 for `getting-there`, 1 for `confident`; `detailed` -> up to 3).
     - **`coach` vs. `do_it_for_me` mode**: `"coach"` returns diagnostic blanks/questions with `assigned_role`, `role_disclaimer`, and `role_prompt` set to `null`; `"rewrite"` maps to `"do_it_for_me"`, which fills `assigned_role`, `role_disclaimer` (for regulated topics), and a self-contained `role_prompt` with `[bracketed placeholders]`.
     - **Zero-assumption & design rules**: Instructs Gemini never to invent facts (`missing_details`), and for drawing/UI/branding/media prompts to check design fundamentals (hierarchy, alignment, contrast, spacing/grid, proportions, typography) and populate `avoid_list` with anti-AI exclusions.
2. **Keep the JSON schema, types, and validator in sync**:
   - If you add, rename, or remove fields returned by Gemini, update `ANALYSIS_RESPONSE_SCHEMA`, the TypeScript types (`PromptHint`, `PromptAnalysis`), and `validateAnalysisJson` in [src/background/gemini.ts](src/background/gemini.ts).
   - If the in-page card needs to show new fields, update the content script state/mapping in [src/content/index.ts](src/content/index.ts) and UI props in [src/content/ui/SuggestionCard.tsx](src/content/ui/SuggestionCard.tsx).
3. **Test, rebuild, and reload**:
   - You can quickly inspect raw JSON output using the temporary **Test analyzePrompt** button at the bottom of **Settings**.
   - After editing source files, rebuild and reload the extension:

     ```bash
     npm run build
     ```

     Then open `chrome://extensions` and click the **Reload** icon on Prompt Coach.

## Privacy

- **Local-only key & settings**: Your API key, skill level, settings, shortcuts, and daily counter stay in `chrome.storage.local` on your device.
- **Background-only API access**: Only the background service worker (`src/background/index.ts` -> `src/background/gemini.ts`) reads your `apiKey` and sends requests to `https://generativelanguage.googleapis.com/*` using the `x-goog-api-key` header. Your key is never passed to page content scripts.
- **Scoped page reading**: On supported sites, the content script only reads the active chat prompt box—never any other input on the page—and sends your draft directly from your browser to Google's Gemini API only when auto-suggest is enabled (at 4+ words) or when you explicitly trigger a check.
- **Zero tracking**: No analytics, no telemetry, no remote scripts, no remote fonts (fonts are bundled locally under `public/fonts/`), and neither keys nor prompt drafts are logged to the console.
- **Minimal permissions**: Requests only `"storage"` plus host access for `https://generativelanguage.googleapis.com/*`.

## Known limits

- **Daily limit**: Built-in daily cap of `10` checks per UTC day (`DAILY_LIMIT` in [src/lib/storage.ts](src/lib/storage.ts)), in addition to Google Gemini's own free-tier rate limits.
- **Minimum prompt length**: Drafts shorter than `4` words (`MIN_DRAFT_WORDS` in [src/content/index.ts](src/content/index.ts)) are ignored until you type more.
- **Site selector coverage**: ChatGPT has site-specific input and send-button selectors; the other 14 sites currently use generic visible `textarea` / `contenteditable` / `textbox` detection near the bottom of the viewport, so site UI updates may occasionally shift button placement.
- **Settings UI scope**: Live updates for typing pause delay (`waitMs`, default `1200` ms) and hint detail (`hintAmount`, default `"balanced"`) are wired through storage and the content script, though the **Preferences** tab currently exposes controls only for **Auto suggest**, **Theme**, and **Coaching mode**.
- **Unpacked install**: Distributed for `chrome://extensions` Developer mode rather than Chrome Web Store.

## Add a new site

Supported sites come from one source list in [src/content/sites.ts](src/content/sites.ts). Both the extension manifest's `content_scripts` match list (generated at build time by [vite.config.ts](vite.config.ts)) and the toggles in **Settings -> Sites** update automatically from it.

Add one entry line to `SUPPORTED_SITES` in [src/content/sites.ts](src/content/sites.ts):

```ts
{ id: "mysite", name: "My AI Chat", domainLabel: "chat.example.com", matches: ["https://chat.example.com/*"] },
```

If generic detection does not find the text box or send button on that site, add optional `inputSelectors` and `sendSelectors` arrays on that entry as well. Then run `npm run build` and reload the extension in `chrome://extensions`.

## License

MIT — see [LICENSE](LICENSE) (`Copyright (c) 2026 Manascript307`).
