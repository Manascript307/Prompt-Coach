import { getStorage } from "../lib/storage";
import { analyzePrompt, testKey, type AnalyzePromptInput } from "./gemini";

// Open onboarding in a new browser tab when the extension is first installed.
chrome?.runtime?.onInstalled?.addListener((details) => {
  if (details.reason === "install") {
    chrome?.runtime?.openOptionsPage?.();
  }
});

// Forward browser-wide keyboard commands to the active tab's content script.
chrome?.commands?.onCommand?.addListener((command, tab) => {
  if (typeof tab?.id === "number") {
    chrome?.tabs?.sendMessage?.(tab.id, { type: "COMMAND", command }, () => {
      void chrome?.runtime?.lastError;
    });
    return;
  }

  chrome?.tabs?.query?.({ active: true, currentWindow: true }, (tabs) => {
    const activeTabId = tabs[0]?.id;
    if (typeof activeTabId !== "number") return;
    chrome?.tabs?.sendMessage?.(activeTabId, { type: "COMMAND", command }, () => {
      void chrome?.runtime?.lastError;
    });
  });
});

// Handle messages from the options page and content scripts without exposing the API key.
chrome?.runtime?.onMessage?.addListener((message, sender, sendResponse) => {
  const runtimeId = chrome?.runtime?.id;
  if (runtimeId && sender.id && sender.id !== runtimeId) {
    return false;
  }

  if (!message || typeof message !== "object") {
    return false;
  }

  const req = message as {
    type?: unknown;
    apiKey?: unknown;
    draft?: unknown;
    site?: unknown;
    payload?: unknown;
  };

  if (req.type === "OPEN_OPTIONS") {
    chrome?.runtime?.openOptionsPage?.();
    return false;
  }

  if (req.type === "TEST_GEMINI_KEY") {
    const key = typeof req.apiKey === "string" ? req.apiKey : "";
    void testKey(key).then((status) => sendResponse({ status }));
    return true;
  }

  if (req.type === "ANALYZE") {
    if (typeof req.draft !== "string") {
      sendResponse({ ok: false, error: "invalidResponse" });
      return false;
    }

    const draft = req.draft;
    const site = typeof req.site === "string" ? req.site : undefined;

    void getStorage(["level", "settings"]).then(({ level, settings }) =>
      analyzePrompt({
        draft,
        level,
        mode: settings.mode,
        hintAmount: settings.hintAmount,
        site,
      }).then((result) => sendResponse(result)),
    );
    return true;
  }

  if (req.type === "ANALYZE_PROMPT") {
    const payload = req.payload as Partial<AnalyzePromptInput> | undefined;
    if (!payload || typeof payload.draft !== "string") {
      sendResponse({ ok: false, error: "invalidResponse" });
      return false;
    }

    void analyzePrompt({
      draft: payload.draft,
      level: payload.level ?? null,
      mode: payload.mode === "rewrite" ? "rewrite" : "coach",
      site: typeof payload.site === "string" ? payload.site : undefined,
    }).then((result) => sendResponse(result));
    return true;
  }

  return false;
});

export {};
