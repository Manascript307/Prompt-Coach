import type { CoachSettings } from "../lib/storage";

export type SupportedSite = {
  id: string;
  name: string;
  domainLabel: string;
  matches: readonly string[];
  inputSelectors?: readonly string[];
  sendSelectors?: readonly string[];
  actionSelectors?: readonly string[];
  actionRowSelectors?: readonly string[];
};

// Add a new supported AI chat site on one line here; manifest matches and Settings switches read from this list.
export const SUPPORTED_SITES: readonly SupportedSite[] = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    domainLabel: "chatgpt.com",
    matches: ["https://chatgpt.com/*"],
    inputSelectors: ["#prompt-textarea", 'textarea[name="prompt-textarea"]'],
    sendSelectors: ['button[data-testid="send-button"]', 'button[aria-label*="Send" i]'],
    actionSelectors: [
      'button[data-testid="composer-speech-button"]',
      'button[aria-label*="Dictate" i]',
      'button[aria-label*="Start voice" i]',
      'button[aria-label*="Voice" i]',
    ],
    actionRowSelectors: ['[data-testid="composer-footer-actions"]'],
  },
  { id: "claude", name: "Claude", domainLabel: "claude.ai", matches: ["https://claude.ai/*"] },
  {
    id: "gemini",
    name: "Gemini",
    domainLabel: "gemini.google.com",
    matches: ["https://gemini.google.com/*"],
    inputSelectors: [
      'input-area-v2 rich-textarea [contenteditable="true"]',
      'rich-textarea [contenteditable="true"]',
    ],
    sendSelectors: ['button[aria-label*="Send" i]', "button.send-button"],
    actionSelectors: [
      'button[aria-label*="Use microphone" i]',
      'button[aria-label*="microphone" i]',
      'button[aria-label*="Voice" i]',
      ".mic-button-container button",
    ],
    actionRowSelectors: [
      ".trailing-actions-wrapper",
      ".input-buttons-wrapper-bottom",
      ".actions-container",
    ],
  },
  {
    id: "aistudio",
    name: "Google AI Studio",
    domainLabel: "aistudio.google.com",
    matches: ["https://aistudio.google.com/*"],
  },
  {
    id: "copilot",
    name: "Microsoft Copilot",
    domainLabel: "copilot.microsoft.com",
    matches: ["https://copilot.microsoft.com/*"],
  },
  {
    id: "perplexity",
    name: "Perplexity",
    domainLabel: "www.perplexity.ai",
    matches: ["https://www.perplexity.ai/*"],
  },
  { id: "grok", name: "Grok", domainLabel: "grok.com", matches: ["https://grok.com/*"] },
  {
    id: "deepseek",
    name: "DeepSeek",
    domainLabel: "chat.deepseek.com",
    matches: ["https://chat.deepseek.com/*"],
  },
  {
    id: "mistral",
    name: "Mistral Le Chat",
    domainLabel: "chat.mistral.ai",
    matches: ["https://chat.mistral.ai/*"],
  },
  { id: "meta", name: "Meta AI", domainLabel: "www.meta.ai", matches: ["https://www.meta.ai/*"] },
  { id: "poe", name: "Poe", domainLabel: "poe.com", matches: ["https://poe.com/*"] },
  { id: "you", name: "You.com", domainLabel: "you.com", matches: ["https://you.com/*"] },
  { id: "kimi", name: "Kimi", domainLabel: "www.kimi.com", matches: ["https://www.kimi.com/*"] },
  {
    id: "qwen",
    name: "Qwen Chat",
    domainLabel: "chat.qwen.ai",
    matches: ["https://chat.qwen.ai/*"],
  },
  {
    id: "huggingchat",
    name: "HuggingChat",
    domainLabel: "huggingface.co/chat",
    matches: ["https://huggingface.co/chat*"],
  },
];

export function getManifestMatches(): string[] {
  return SUPPORTED_SITES.flatMap((site) => site.matches);
}

function matchesPattern(url: URL, pattern: string): boolean {
  const match = /^https:\/\/([^/]+)(\/.*)$/.exec(pattern);
  if (!match || url.protocol !== "https:") return false;

  const [, hostPattern, pathPattern] = match;
  if (url.hostname !== hostPattern) return false;

  const prefix = pathPattern.endsWith("*") ? pathPattern.slice(0, -1) : pathPattern;
  return pathPattern.endsWith("*")
    ? `${url.pathname}${url.search}`.startsWith(prefix)
    : url.pathname === pathPattern;
}

export function findSiteForUrl(href: string): SupportedSite | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }

  return (
    SUPPORTED_SITES.find((site) => site.matches.some((pattern) => matchesPattern(url, pattern))) ??
    null
  );
}

export function isSiteEnabled(settings: Pick<CoachSettings, "sites">, siteId: string): boolean {
  return settings.sites[siteId] !== false;
}
