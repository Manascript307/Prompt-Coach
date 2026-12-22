import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { AnalyzePromptResult } from "../background/gemini";
import {
  createInitialStorage,
  getStorage,
  onStorageChange,
  setStorage,
  type CoachSettings,
} from "../lib/storage";
import { CoachWidget, type CoachWidgetState } from "./CoachWidget";
import { findPromptInput, findSendButton, insertTextIntoPromptBox, readPromptDraft } from "./dom";
import { findSiteForUrl, isSiteEnabled, type SupportedSite } from "./sites";
import { contentCss } from "./ui";

// Minimum number of words required before analyzing a draft.
export const MIN_DRAFT_WORDS = 4;

const OBSERVER_THROTTLE_MS = 250;

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function sendAnalyzeMessage(draft: string, siteId: string): Promise<AnalyzePromptResult> {
  const sendMessage = typeof chrome !== "undefined" ? chrome.runtime?.sendMessage : undefined;
  if (!sendMessage) {
    return Promise.resolve({ ok: false, error: "network" });
  }

  return new Promise((resolve) => {
    try {
      sendMessage({ type: "ANALYZE", draft, site: siteId }, (response) => {
        if (chrome?.runtime?.lastError || !response || typeof response !== "object") {
          resolve({ ok: false, error: "network" });
          return;
        }
        resolve(response as AnalyzePromptResult);
      });
    } catch {
      resolve({ ok: false, error: "network" });
    }
  });
}

function mapErrorDetails(error: AnalyzePromptResult & { ok: false }): {
  title: string;
  summary: string;
} {
  switch (error.error) {
    case "limitReached":
      return {
        title: "Daily free limit reached",
        summary:
          "Today’s coaching limit is reached. Keep writing—Prompt Coach will stay out of the way.",
      };
    case "wrongKey":
      return {
        title: "Gemini API key needed",
        summary: "Open Settings to add or verify your Gemini API key.",
      };
    case "rateLimited":
      return {
        title: "Too many requests",
        summary: "Gemini asked us to slow down. Wait a moment and try again.",
      };
    case "network":
    case "invalidResponse":
      return {
        title: "Couldn’t check your prompt",
        summary: "Check your internet connection or try again in a moment.",
      };
  }
}

function mountContentCoach(site: SupportedSite) {
  let onboardingComplete = false;
  let settings: CoachSettings = createInitialStorage().settings;

  let currentInput: HTMLElement | null = null;
  let currentSendButton: HTMLElement | null = null;
  let currentHost: HTMLElement | null = null;
  let reactRoot: Root | null = null;
  let debounceTimer: number | undefined;
  let syncTimer: number | undefined;
  let requestSeq = 0;
  let lastAnalyzedDraft = "";

  const isSiteActive = () => onboardingComplete && isSiteEnabled(settings, site.id);
  const isAutoListeningAllowed = () => isSiteActive() && settings.autoSuggest;

  let widgetState: CoachWidgetState = {
    phase: "idle",
    enabled: false,
    autoSuggest: settings.autoSuggest,
    suggestOnClick: false,
    openPanel: null,
    hints: [],
    selectedHintLabels: [],
    activeHintLabel: null,
    errorTitle: "",
    errorSummary: "",
    showTooltip: false,
    popoverAlign: "right",
  };

  function renderWidget() {
    if (!reactRoot || !currentHost) return;
    currentHost.dataset.theme = settings.theme;
    reactRoot.render(
      createElement(CoachWidget, {
        onAddToPrompt: handleAddToPrompt,
        onButtonClick: handleButtonClick,
        onButtonContextMenu: handleButtonContextMenu,
        onClosePanel: () => updateWidget({ openPanel: null }),
        onInsertHint: handleInsertSingle,
        onOpenSettings: handleOpenSettings,
        onToggleAutoSuggest: handleToggleAutoSuggest,
        onToggleHint: handleToggleHint,
        onToggleSuggestOnClick: handleToggleSuggestOnClick,
        state: widgetState,
      }),
    );
  }

  function updateWidget(patch: Partial<CoachWidgetState>) {
    widgetState = { ...widgetState, ...patch };
    renderWidget();
  }

  function clearDebounce() {
    if (debounceTimer !== undefined) {
      window.clearTimeout(debounceTimer);
      debounceTimer = undefined;
    }
  }

  async function runAnalyze(draft: string) {
    if (!isSiteActive()) return;
    const seq = ++requestSeq;
    updateWidget({ phase: "thinking", showTooltip: false });

    const response = await sendAnalyzeMessage(draft, site.id);
    if (seq !== requestSeq) return;
    lastAnalyzedDraft = draft;

    if (response.ok) {
      if (response.result.verdict === "good" || response.result.hints.length === 0) {
        updateWidget({
          phase: "good",
          hints: [],
          selectedHintLabels: [],
          activeHintLabel: null,
          errorTitle: "",
          errorSummary: "",
        });
        return;
      }

      updateWidget({
        phase: "hints",
        hints: response.result.hints,
        selectedHintLabels: [],
        activeHintLabel: null,
        errorTitle: "",
        errorSummary: "",
        openPanel: "card",
      });
      return;
    }

    const details = mapErrorDetails(response);
    updateWidget({
      phase: "error",
      hints: [],
      selectedHintLabels: [],
      activeHintLabel: null,
      errorTitle: details.title,
      errorSummary: details.summary,
    });
  }

  function handleInputActivity() {
    clearDebounce();
    // Never read the prompt box or any field when auto suggest or site coaching is off.
    if (!isAutoListeningAllowed() || !currentInput) return;

    const draft = readPromptDraft(currentInput);
    if (countWords(draft) < MIN_DRAFT_WORDS) {
      if (widgetState.phase !== "idle") {
        updateWidget({
          phase: "idle",
          hints: [],
          selectedHintLabels: [],
          activeHintLabel: null,
          openPanel: widgetState.openPanel === "card" ? null : widgetState.openPanel,
        });
      }
      return;
    }

    const waitMs = Math.max(200, settings.waitMs);
    const targetInput = currentInput;
    debounceTimer = window.setTimeout(() => {
      debounceTimer = undefined;
      if (!isAutoListeningAllowed() || currentInput !== targetInput || !targetInput.isConnected) {
        return;
      }
      const latestDraft = readPromptDraft(targetInput);
      if (countWords(latestDraft) < MIN_DRAFT_WORDS) return;
      if (latestDraft === lastAnalyzedDraft && widgetState.phase !== "idle") return;
      void runAnalyze(latestDraft);
    }, waitMs);
  }

  function handleButtonClick() {
    if (widgetState.openPanel !== null) {
      updateWidget({ openPanel: null });
      return;
    }

    if (!isSiteActive()) {
      updateWidget({ openPanel: "menu" });
      return;
    }

    if (
      widgetState.phase === "hints" ||
      widgetState.phase === "good" ||
      widgetState.phase === "error"
    ) {
      updateWidget({ openPanel: "card", showTooltip: false });
      return;
    }

    if (widgetState.suggestOnClick && currentInput) {
      const draft = readPromptDraft(currentInput);
      if (countWords(draft) >= MIN_DRAFT_WORDS) {
        void runAnalyze(draft);
        return;
      }
    }

    updateWidget({ openPanel: "menu", showTooltip: false });
  }

  function handleButtonContextMenu() {
    updateWidget({ openPanel: widgetState.openPanel === "menu" ? null : "menu" });
  }

  function handleToggleSuggestOnClick(next: boolean) {
    updateWidget({
      suggestOnClick: next,
      showTooltip: next && widgetState.phase === "idle",
    });
  }

  function handleToggleAutoSuggest(next: boolean) {
    const nextSettings: CoachSettings = { ...settings, autoSuggest: next };
    settings = nextSettings;
    if (!next) clearDebounce();
    void setStorage({ settings: nextSettings });
    updateWidget({ autoSuggest: next });
  }

  function handleOpenSettings() {
    try {
      chrome?.runtime?.sendMessage?.({ type: "OPEN_OPTIONS" }, () => {
        void chrome?.runtime?.lastError;
      });
    } catch {
      // Ignore if extension context was invalidated on reload.
    }
  }

  function handleToggleHint(label: string) {
    const exists = widgetState.selectedHintLabels.includes(label);
    const nextSelected = exists
      ? widgetState.selectedHintLabels.filter((item) => item !== label)
      : [...widgetState.selectedHintLabels, label];
    const nextActive = exists ? (nextSelected[nextSelected.length - 1] ?? null) : label;

    updateWidget({
      selectedHintLabels: nextSelected,
      activeHintLabel: nextActive,
    });
  }

  function handleAddToPrompt() {
    if (!currentInput) return;
    const chosen = widgetState.hints.filter((item) =>
      widgetState.selectedHintLabels.includes(item.label),
    );
    const text = chosen
      .map((item) => (item.insert && item.insert.trim() ? item.insert.trim() : item.hint.trim()))
      .filter(Boolean)
      .join("\n");

    if (!text) return;
    insertTextIntoPromptBox(currentInput, text);
    lastAnalyzedDraft = "";
    updateWidget({
      openPanel: null,
      selectedHintLabels: [],
      activeHintLabel: null,
    });
  }

  function handleInsertSingle(text: string) {
    if (!currentInput) return;
    insertTextIntoPromptBox(currentInput, text);
    lastAnalyzedDraft = "";
    updateWidget({
      openPanel: null,
      selectedHintLabels: [],
      activeHintLabel: null,
    });
  }

  function detachInputListeners() {
    if (!currentInput) return;
    currentInput.removeEventListener("input", handleInputActivity);
    currentInput = null;
  }

  function cleanupHost() {
    clearDebounce();
    detachInputListeners();
    currentSendButton = null;
    if (reactRoot) {
      reactRoot.unmount();
      reactRoot = null;
    }
    if (currentHost) {
      currentHost.remove();
      currentHost = null;
    }
    // Remove any orphaned hosts left over from SPA transitions or extension reloads.
    for (const stale of document.querySelectorAll("[data-prompt-coach-host]")) {
      stale.remove();
    }
  }

  function positionHost(host: HTMLElement, input: HTMLElement, sendButton: HTMLElement | null) {
    if (sendButton?.parentElement) {
      host.style.position = "relative";
      host.style.bottom = "";
      host.style.right = "";
      host.style.display = "inline-flex";
      host.style.alignItems = "center";
      host.style.flex = "none";
      host.style.marginInlineEnd = "6px";
      host.style.zIndex = "2147483640";
      if (
        host.parentElement !== sendButton.parentElement ||
        host.nextElementSibling !== sendButton
      ) {
        sendButton.parentElement.insertBefore(host, sendButton);
      }
    } else {
      const container = input.parentElement ?? document.body;
      if (window.getComputedStyle(container).position === "static") {
        container.style.position = "relative";
      }
      host.style.position = "absolute";
      host.style.bottom = "8px";
      host.style.right = "8px";
      host.style.display = "inline-flex";
      host.style.alignItems = "center";
      host.style.marginInlineEnd = "0";
      host.style.zIndex = "2147483640";
      if (host.parentElement !== container) {
        container.appendChild(host);
      }
    }

    const rect = host.getBoundingClientRect();
    const align = rect.left < 360 ? "left" : "right";
    if (widgetState.popoverAlign !== align) {
      widgetState = { ...widgetState, popoverAlign: align };
    }
  }

  function createShadowHost(): { host: HTMLElement; mount: HTMLDivElement } {
    const host = document.createElement("span");
    host.dataset.promptCoachHost = "true";
    host.dataset.theme = settings.theme;

    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = contentCss;

    const mount = document.createElement("div");
    mount.className = "coach-root";
    shadow.append(style, mount);

    return { host, mount };
  }

  function attachOrSync() {
    const nextInput = findPromptInput(site);
    const nextSend = nextInput ? findSendButton(nextInput, site) : null;

    if (!nextInput) {
      if (currentHost || currentInput) {
        cleanupHost();
      }
      return;
    }

    if (nextInput !== currentInput) {
      cleanupHost();
      currentInput = nextInput;
      currentSendButton = nextSend;
      lastAnalyzedDraft = "";

      const { host, mount } = createShadowHost();
      currentHost = host;
      reactRoot = createRoot(mount);

      nextInput.addEventListener("input", handleInputActivity);
      positionHost(host, nextInput, nextSend);

      widgetState = {
        ...widgetState,
        phase: "idle",
        enabled: isSiteActive(),
        autoSuggest: settings.autoSuggest,
        openPanel: null,
        hints: [],
        selectedHintLabels: [],
        activeHintLabel: null,
        errorTitle: "",
        errorSummary: "",
      };
      renderWidget();
      return;
    }

    if (nextSend !== currentSendButton || !currentHost?.isConnected) {
      currentSendButton = nextSend;
      if (currentHost) {
        positionHost(currentHost, nextInput, nextSend);
        renderWidget();
      }
    }
  }

  function scheduleSync() {
    if (syncTimer !== undefined) return;
    syncTimer = window.setTimeout(() => {
      syncTimer = undefined;
      attachOrSync();
    }, OBSERVER_THROTTLE_MS);
  }

  async function refreshSettings() {
    const stored = await getStorage(["onboardingComplete", "settings"]);
    onboardingComplete = stored.onboardingComplete;
    settings = stored.settings;

    const enabled = isSiteActive();
    if (!isAutoListeningAllowed()) {
      clearDebounce();
    }

    if (currentHost) {
      updateWidget({
        enabled,
        autoSuggest: settings.autoSuggest,
        phase: enabled ? widgetState.phase : "idle",
      });
    } else {
      attachOrSync();
    }
  }

  const observer = new MutationObserver((mutations) => {
    const hasExternalMutation = mutations.some(
      (mutation) => !currentHost || !currentHost.contains(mutation.target),
    );
    if (hasExternalMutation) {
      scheduleSync();
    }
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }

  window.addEventListener("popstate", scheduleSync);
  window.addEventListener("hashchange", scheduleSync);
  onStorageChange(() => {
    void refreshSettings();
  });

  void refreshSettings().then(() => {
    attachOrSync();
  });
}

const activeSite = findSiteForUrl(window.location.href);
if (activeSite) {
  mountContentCoach(activeSite);
}
