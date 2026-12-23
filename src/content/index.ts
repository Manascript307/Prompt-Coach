import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { AnalyzePromptResult } from "../background/gemini";
import { matchesShortcut } from "../lib/shortcuts";
import {
  createInitialStorage,
  getStorage,
  onStorageChange,
  setStorage,
  type CoachSettings,
  type HintAmount,
  type Level,
  type Shortcuts,
} from "../lib/storage";
import { CoachWidget, type CoachWidgetState } from "./CoachWidget";
import {
  findComposerScope,
  findEmptyActionPlacement,
  findPromptInput,
  findSendButton,
  insertTextIntoPromptBox,
  readPromptDraft,
  type EmptyActionPlacement,
} from "./dom";
import { findSiteForUrl, isSiteEnabled, type SupportedSite } from "./sites";
import { contentCss, type SuggestionHintItem } from "./ui";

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

function applyHintLimit(
  hints: readonly SuggestionHintItem[],
  hintAmount: HintAmount,
  level: Level | null,
): readonly SuggestionHintItem[] {
  const maxHints =
    hintAmount === "concise"
      ? 1
      : hintAmount === "detailed"
        ? 3
        : level === "confident"
          ? 1
          : level === "getting-there"
            ? 2
            : 3;
  return hints.slice(0, maxHints);
}

function mountContentCoach(site: SupportedSite) {
  let onboardingComplete = false;
  let level: Level | null = null;
  let settings: CoachSettings = createInitialStorage().settings;
  let shortcuts: Shortcuts = createInitialStorage().shortcuts;

  let currentInput: HTMLElement | null = null;
  let currentSendButton: HTMLElement | null = null;
  let currentPlacementAnchor: HTMLElement | null = null;
  let currentHost: HTMLElement | null = null;
  let reactRoot: Root | null = null;
  let scopeObserver: MutationObserver | null = null;
  let debounceTimer: number | undefined;
  let syncTimer: number | undefined;
  let tooltipTimer: number | undefined;
  let requestSeq = 0;
  let lastAnalyzedDraft = "";
  let lastRawHints: readonly SuggestionHintItem[] = [];

  const isSiteActive = () => onboardingComplete && isSiteEnabled(settings, site.id);
  const isAutoListeningAllowed = () => isSiteActive() && settings.autoSuggest;

  let widgetState: CoachWidgetState = {
    phase: "idle",
    enabled: false,
    compact: false,
    autoSuggest: settings.autoSuggest,
    suggestOnClick: false,
    openPanel: null,
    hints: [],
    selectedHintLabels: [],
    activeHintLabel: null,
    errorTitle: "",
    errorSummary: "",
    showTooltip: false,
    tooltipText: undefined,
    popoverAlign: "right",
  };

  function computeCompact(
    sendButton: HTMLElement | null,
    phase: CoachWidgetState["phase"],
    hintsCount: number,
  ): boolean {
    return !sendButton && phase === "idle" && hintsCount === 0;
  }

  function renderWidget() {
    if (!reactRoot || !currentHost) return;
    currentHost.dataset.theme = settings.theme;
    const compact = computeCompact(currentSendButton, widgetState.phase, widgetState.hints.length);
    if (widgetState.compact !== compact) {
      widgetState = { ...widgetState, compact };
    }
    reactRoot.render(
      createElement(CoachWidget, {
        onAddToPrompt: handleAddToPrompt,
        onButtonClick: handleButtonClick,
        onButtonContextMenu: handleButtonContextMenu,
        onClosePanel: () => closeOpenPanel({ restoreFocus: true }),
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

  function clearTooltipTimer() {
    if (tooltipTimer !== undefined) {
      window.clearTimeout(tooltipTimer);
      tooltipTimer = undefined;
    }
  }

  function showTransientTooltip(text: string) {
    if (widgetState.openPanel !== null) return;
    clearTooltipTimer();
    updateWidget({ showTooltip: true, tooltipText: text });
    tooltipTimer = window.setTimeout(() => {
      tooltipTimer = undefined;
      updateWidget({ showTooltip: false, tooltipText: undefined });
    }, 2000);
  }

  async function runAnalyze(draft: string, options?: { openResult?: boolean }) {
    if (!isSiteActive()) return;
    const seq = ++requestSeq;
    clearTooltipTimer();
    updateWidget({ phase: "thinking", showTooltip: false, tooltipText: undefined });

    const response = await sendAnalyzeMessage(draft, site.id);
    if (seq !== requestSeq) return;
    lastAnalyzedDraft = draft;

    if (response.ok) {
      lastRawHints = response.result.hints;
      const visibleHints = applyHintLimit(response.result.hints, settings.hintAmount, level);
      if (response.result.verdict === "good" || visibleHints.length === 0) {
        lastRawHints = [];
        updateWidget({
          phase: "good",
          hints: [],
          selectedHintLabels: [],
          activeHintLabel: null,
          errorTitle: "",
          errorSummary: "",
          openPanel: options?.openResult ? "card" : widgetState.openPanel,
        });
        return;
      }

      updateWidget({
        phase: "hints",
        hints: visibleHints,
        selectedHintLabels: [],
        activeHintLabel: null,
        errorTitle: "",
        errorSummary: "",
        openPanel: "card",
      });
      return;
    }

    lastRawHints = [];
    const details = mapErrorDetails(response);
    updateWidget({
      phase: "error",
      hints: [],
      selectedHintLabels: [],
      activeHintLabel: null,
      errorTitle: details.title,
      errorSummary: details.summary,
      openPanel: options?.openResult ? "card" : widgetState.openPanel,
    });
  }

  function handleInputActivity() {
    clearDebounce();
    scheduleSync();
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
      closeOpenPanel();
      return;
    }

    if (!isSiteActive()) {
      clearTooltipTimer();
      updateWidget({ openPanel: "menu", showTooltip: false, tooltipText: undefined });
      return;
    }

    if (
      widgetState.phase === "hints" ||
      widgetState.phase === "good" ||
      widgetState.phase === "error"
    ) {
      clearTooltipTimer();
      updateWidget({
        openPanel: "card",
        selectedHintLabels: [],
        activeHintLabel: null,
        showTooltip: false,
        tooltipText: undefined,
      });
      return;
    }

    if (widgetState.suggestOnClick && currentInput) {
      const draft = readPromptDraft(currentInput);
      if (countWords(draft) >= MIN_DRAFT_WORDS) {
        void runAnalyze(draft, { openResult: true });
        return;
      }
    }

    clearTooltipTimer();
    updateWidget({ openPanel: "menu", showTooltip: false, tooltipText: undefined });
  }

  function handleButtonContextMenu() {
    if (widgetState.openPanel === "menu") {
      closeOpenPanel();
      return;
    }
    clearTooltipTimer();
    updateWidget({
      openPanel: "menu",
      selectedHintLabels: [],
      activeHintLabel: null,
      showTooltip: false,
      tooltipText: undefined,
    });
  }

  function handleToggleSuggestOnClick(next: boolean) {
    updateWidget({
      suggestOnClick: next,
      showTooltip: next && widgetState.phase === "idle",
      tooltipText: undefined,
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
    closeOpenPanel({ restoreFocus: true });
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
    const nextActive = exists
      ? widgetState.activeHintLabel === label
        ? (nextSelected[nextSelected.length - 1] ?? null)
        : widgetState.activeHintLabel
      : label;

    updateWidget({
      selectedHintLabels: nextSelected,
      activeHintLabel: nextActive,
    });
  }

  function focusPromptIfInsideWidget() {
    const active = currentHost?.shadowRoot?.activeElement;
    if (active && currentInput?.isConnected) {
      currentInput.focus();
    }
  }

  function closeOpenPanel(options?: { restoreFocus?: boolean }) {
    clearTooltipTimer();
    if (options?.restoreFocus) {
      focusPromptIfInsideWidget();
    }
    if (
      widgetState.openPanel === null &&
      widgetState.selectedHintLabels.length === 0 &&
      widgetState.activeHintLabel === null &&
      !widgetState.showTooltip
    ) {
      return;
    }
    updateWidget({
      openPanel: null,
      selectedHintLabels: [],
      activeHintLabel: null,
      showTooltip: false,
      tooltipText: undefined,
    });
  }

  function dismissOpenPanel() {
    closeOpenPanel({ restoreFocus: true });
  }

  function completeHintInsertion(rawText: string): boolean {
    const trimmed = rawText.trim();
    const targetInput =
      currentInput && currentInput.isConnected ? currentInput : findPromptInput(site);
    if (!targetInput || !trimmed) {
      closeOpenPanel();
      return false;
    }

    currentInput = targetInput;
    insertTextIntoPromptBox(targetInput, trimmed);
    requestSeq++;
    lastAnalyzedDraft = "";
    lastRawHints = [];
    clearTooltipTimer();
    updateWidget({
      phase: "idle",
      hints: [],
      openPanel: null,
      selectedHintLabels: [],
      activeHintLabel: null,
      errorTitle: "",
      errorSummary: "",
      showTooltip: false,
      tooltipText: undefined,
    });
    targetInput.focus();
    return true;
  }

  function applyHintItem(item: SuggestionHintItem | undefined): boolean {
    if (!item) return false;
    const text = item.insert && item.insert.trim() ? item.insert.trim() : item.hint.trim();
    return completeHintInsertion(text);
  }

  function moveHintFocus(direction: 1 | -1) {
    const hints = widgetState.hints;
    if (hints.length === 0) return;
    const currentIndex = hints.findIndex((item) => item.label === widgetState.activeHintLabel);
    const nextIndex =
      currentIndex === -1
        ? direction === 1
          ? 0
          : hints.length - 1
        : (currentIndex + direction + hints.length) % hints.length;
    updateWidget({ activeHintLabel: hints[nextIndex].label });
  }

  function applySelectedOrFocusedHint(): boolean {
    if (!currentInput || widgetState.hints.length === 0) return false;
    if (widgetState.selectedHintLabels.length > 1) {
      handleAddToPrompt();
      return true;
    }
    if (widgetState.activeHintLabel) {
      const focused = widgetState.hints.find((item) => item.label === widgetState.activeHintLabel);
      if (focused) return applyHintItem(focused);
    }
    if (widgetState.selectedHintLabels.length === 1) {
      handleAddToPrompt();
      return true;
    }
    return applyHintItem(widgetState.hints[0]);
  }

  function handleAddToPrompt() {
    const chosen = widgetState.hints.filter((item) =>
      widgetState.selectedHintLabels.includes(item.label),
    );
    const text = chosen
      .map((item) => (item.insert && item.insert.trim() ? item.insert.trim() : item.hint.trim()))
      .filter(Boolean)
      .join("\n");

    completeHintInsertion(text);
  }

  function handleInsertSingle(text: string) {
    completeHintInsertion(text);
  }

  function detachInputListeners() {
    if (!currentInput) return;
    currentInput.removeEventListener("input", handleInputActivity);
    currentInput = null;
  }

  function detachScopeObserver() {
    if (scopeObserver) {
      scopeObserver.disconnect();
      scopeObserver = null;
    }
  }

  function attachScopeObserver(input: HTMLElement) {
    detachScopeObserver();
    const scope = findComposerScope(input);
    scopeObserver = new MutationObserver((mutations) => {
      const hasExternalMutation = mutations.some(
        (mutation) => !currentHost || !currentHost.contains(mutation.target),
      );
      if (hasExternalMutation) {
        scheduleSync();
      }
    });
    scopeObserver.observe(scope, {
      attributes: true,
      attributeFilter: ["hidden", "style", "class", "aria-hidden", "disabled"],
      childList: true,
      subtree: true,
    });
  }

  function removeDuplicateHosts(keep: HTMLElement | null) {
    for (const stale of document.querySelectorAll("[data-prompt-coach-host]")) {
      if (stale !== keep) {
        stale.remove();
      }
    }
  }

  function cleanupHost() {
    requestSeq++;
    lastAnalyzedDraft = "";
    lastRawHints = [];
    clearDebounce();
    clearTooltipTimer();
    detachScopeObserver();
    detachInputListeners();
    currentSendButton = null;
    currentPlacementAnchor = null;
    widgetState = {
      ...widgetState,
      phase: "idle",
      openPanel: null,
      hints: [],
      selectedHintLabels: [],
      activeHintLabel: null,
      errorTitle: "",
      errorSummary: "",
      showTooltip: false,
      tooltipText: undefined,
    };
    if (reactRoot) {
      reactRoot.unmount();
      reactRoot = null;
    }
    if (currentHost) {
      currentHost.remove();
      currentHost = null;
    }
    // Remove any orphaned hosts left over from SPA transitions or extension reloads.
    removeDuplicateHosts(null);
  }

  function applyFlowHostStyles(host: HTMLElement) {
    host.style.position = "relative";
    host.style.top = "";
    host.style.bottom = "";
    host.style.right = "";
    host.style.transform = "";
    host.style.display = "inline-flex";
    host.style.alignItems = "center";
    host.style.justifyContent = "center";
    host.style.alignSelf = "center";
    host.style.verticalAlign = "middle";
    host.style.lineHeight = "1";
    host.style.flex = "none";
    host.style.marginInlineEnd = "6px";
    host.style.zIndex = "2147483640";
  }

  function positionHost(
    host: HTMLElement,
    input: HTMLElement,
    sendButton: HTMLElement | null,
    emptyPlacement: EmptyActionPlacement | null,
  ) {
    if (sendButton?.parentElement) {
      applyFlowHostStyles(host);
      if (
        host.parentElement !== sendButton.parentElement ||
        host.nextElementSibling !== sendButton
      ) {
        sendButton.parentElement.insertBefore(host, sendButton);
      }
    } else if (emptyPlacement) {
      applyFlowHostStyles(host);
      const { container, before } = emptyPlacement;
      const validBefore = before && before.parentElement === container ? before : null;
      host.style.marginInlineEnd = validBefore !== null ? "6px" : "0";
      if (
        host.parentElement !== container ||
        (validBefore !== null
          ? host.nextElementSibling !== validBefore
          : container.lastElementChild !== host)
      ) {
        container.insertBefore(host, validBefore);
      }
    } else {
      const container = input.parentElement ?? document.body;
      if (window.getComputedStyle(container).position === "static") {
        container.style.position = "relative";
      }
      const singleLine = container.getBoundingClientRect().height <= 72;
      host.style.position = "absolute";
      host.style.top = singleLine ? "50%" : "";
      host.style.bottom = singleLine ? "" : "8px";
      host.style.transform = singleLine ? "translateY(-50%)" : "";
      host.style.right = "8px";
      host.style.display = "inline-flex";
      host.style.alignItems = "center";
      host.style.justifyContent = "";
      host.style.alignSelf = "";
      host.style.verticalAlign = "";
      host.style.lineHeight = "1";
      host.style.flex = "none";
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

    // Keep widget pointer/click/keyboard events inside the Shadow DOM so host forms do not hijack them.
    const stopShadowEventEscape = (event: Event) => {
      event.stopPropagation();
    };
    for (const type of ["pointerdown", "mousedown", "click", "keydown"] as const) {
      shadow.addEventListener(type, stopShadowEventEscape);
    }

    return { host, mount };
  }

  function attachOrSync() {
    const nextInput = findPromptInput(site);
    const nextSend = nextInput ? findSendButton(nextInput, site) : null;
    const nextEmptyPlacement =
      nextInput && !nextSend ? findEmptyActionPlacement(nextInput, site) : null;
    const nextAnchor =
      nextSend ?? nextEmptyPlacement?.before ?? nextEmptyPlacement?.container ?? null;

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
      currentPlacementAnchor = nextAnchor;
      lastAnalyzedDraft = "";

      const { host, mount } = createShadowHost();
      currentHost = host;
      reactRoot = createRoot(mount);

      nextInput.addEventListener("input", handleInputActivity);
      attachScopeObserver(nextInput);
      positionHost(host, nextInput, nextSend, nextEmptyPlacement);
      removeDuplicateHosts(host);

      widgetState = {
        ...widgetState,
        phase: "idle",
        enabled: isSiteActive(),
        compact: computeCompact(nextSend, "idle", 0),
        autoSuggest: settings.autoSuggest,
        openPanel: null,
        hints: [],
        selectedHintLabels: [],
        activeHintLabel: null,
        errorTitle: "",
        errorSummary: "",
      };
      lastRawHints = [];
      renderWidget();
      return;
    }

    // Clear an active card if the chat box was emptied programmatically (e.g., send or New Chat).
    const clearedWhileActive =
      isSiteActive() &&
      (widgetState.phase !== "idle" || widgetState.openPanel === "card") &&
      countWords(readPromptDraft(nextInput)) < MIN_DRAFT_WORDS;

    if (clearedWhileActive) {
      requestSeq++;
      lastAnalyzedDraft = "";
      lastRawHints = [];
      widgetState = {
        ...widgetState,
        phase: "idle",
        hints: [],
        openPanel: widgetState.openPanel === "card" ? null : widgetState.openPanel,
        selectedHintLabels: [],
        activeHintLabel: null,
        errorTitle: "",
        errorSummary: "",
      };
    }

    const nextCompact = computeCompact(nextSend, widgetState.phase, widgetState.hints.length);
    const placementChanged =
      nextSend !== currentSendButton ||
      nextAnchor !== currentPlacementAnchor ||
      nextCompact !== widgetState.compact ||
      !currentHost?.isConnected;

    if (placementChanged || clearedWhileActive) {
      currentSendButton = nextSend;
      currentPlacementAnchor = nextAnchor;
      if (currentHost) {
        if (placementChanged) {
          positionHost(currentHost, nextInput, nextSend, nextEmptyPlacement);
        }
        removeDuplicateHosts(currentHost);
        renderWidget();
      }
    } else if (currentHost) {
      removeDuplicateHosts(currentHost);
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
    const prevSettings = settings;
    const stored = await getStorage(["onboardingComplete", "level", "settings", "shortcuts"]);
    onboardingComplete = stored.onboardingComplete;
    level = stored.level;
    settings = stored.settings;
    shortcuts = stored.shortcuts;

    const enabled = isSiteActive();
    const autoChanged = settings.autoSuggest !== prevSettings.autoSuggest;
    const waitChanged = settings.waitMs !== prevSettings.waitMs;
    const hintAmountChanged = settings.hintAmount !== prevSettings.hintAmount;
    const modeChanged = settings.mode !== prevSettings.mode;

    if (!isAutoListeningAllowed()) {
      clearDebounce();
    } else if ((autoChanged || waitChanged) && debounceTimer !== undefined) {
      handleInputActivity();
    } else if (autoChanged && widgetState.phase === "idle" && currentInput) {
      handleInputActivity();
    }

    if (hintAmountChanged || modeChanged) {
      lastAnalyzedDraft = "";
    }

    let nextHints = widgetState.hints;
    let nextSelected = widgetState.selectedHintLabels;
    let nextActive = widgetState.activeHintLabel;

    if (!enabled) {
      requestSeq++;
      lastRawHints = [];
      nextHints = [];
      nextSelected = [];
      nextActive = null;
    } else if (hintAmountChanged && lastRawHints.length > 0 && widgetState.phase === "hints") {
      nextHints = applyHintLimit(lastRawHints, settings.hintAmount, level);
      const visibleLabels = new Set(nextHints.map((item) => item.label));
      nextSelected = nextSelected.filter((label) => visibleLabels.has(label));
      if (nextActive && !visibleLabels.has(nextActive)) {
        nextActive = null;
      }
    }

    if (currentHost) {
      updateWidget({
        enabled,
        autoSuggest: settings.autoSuggest,
        phase: enabled ? widgetState.phase : "idle",
        openPanel: enabled
          ? widgetState.openPanel
          : widgetState.openPanel === "card"
            ? null
            : widgetState.openPanel,
        hints: nextHints,
        selectedHintLabels: nextSelected,
        activeHintLabel: nextActive,
      });
    } else {
      attachOrSync();
    }
  }

  function handleWindowPointerDown(event: PointerEvent) {
    if (widgetState.openPanel === null || !currentHost) return;
    if (event.composedPath().includes(currentHost)) return;
    closeOpenPanel();
  }

  function handleWindowKeyDown(event: KeyboardEvent) {
    if (event.isComposing || widgetState.openPanel === null) return;

    const target = event.target as Node | null;
    if (widgetState.openPanel === "menu") {
      const insideMenu = Boolean(
        currentHost && (event.composedPath().includes(currentHost) || currentHost.contains(target)),
      );
      if (insideMenu && matchesShortcut(event, shortcuts.dismissCard)) {
        event.preventDefault();
        event.stopPropagation();
        dismissOpenPanel();
      }
      return;
    }
    const insideOtherEditable =
      target instanceof HTMLElement &&
      currentInput &&
      !currentInput.contains(target) &&
      !currentHost?.contains(target) &&
      (target.isContentEditable ||
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT");
    if (insideOtherEditable) return;

    if (matchesShortcut(event, shortcuts.dismissCard)) {
      event.preventDefault();
      event.stopPropagation();
      dismissOpenPanel();
      return;
    }

    if (widgetState.hints.length === 0) return;

    if (matchesShortcut(event, shortcuts.nextHint)) {
      event.preventDefault();
      event.stopPropagation();
      moveHintFocus(1);
      return;
    }

    if (matchesShortcut(event, shortcuts.prevHint)) {
      event.preventDefault();
      event.stopPropagation();
      moveHintFocus(-1);
      return;
    }

    if (matchesShortcut(event, shortcuts.applyHint)) {
      event.preventDefault();
      event.stopPropagation();
      applySelectedOrFocusedHint();
      return;
    }

    const slotShortcuts = [shortcuts.applyHint1, shortcuts.applyHint2, shortcuts.applyHint3];
    for (let index = 0; index < slotShortcuts.length; index++) {
      if (matchesShortcut(event, slotShortcuts[index])) {
        event.preventDefault();
        event.stopPropagation();
        applyHintItem(widgetState.hints[index]);
        return;
      }
    }
  }

  function handleExtensionCommand(command: string) {
    if (command === "toggle_card") {
      if (widgetState.openPanel !== null) {
        dismissOpenPanel();
        return;
      }
      if (!isSiteActive()) {
        updateWidget({ openPanel: "menu", showTooltip: false });
        return;
      }
      if (
        widgetState.phase === "hints" ||
        widgetState.phase === "good" ||
        widgetState.phase === "error"
      ) {
        updateWidget({ openPanel: "card", showTooltip: false });
      } else {
        updateWidget({ openPanel: "menu", showTooltip: false });
      }
      return;
    }

    if (command === "improve_prompt") {
      if (!isSiteActive()) {
        updateWidget({ openPanel: "menu", showTooltip: false });
        return;
      }
      if (!currentInput) return;
      const draft = readPromptDraft(currentInput);
      if (countWords(draft) < MIN_DRAFT_WORDS) {
        showTransientTooltip(`Write at least ${MIN_DRAFT_WORDS} words to check your prompt.`);
        return;
      }
      if (
        draft === lastAnalyzedDraft &&
        (widgetState.phase === "hints" ||
          widgetState.phase === "good" ||
          widgetState.phase === "error")
      ) {
        updateWidget({ openPanel: "card", showTooltip: false });
        return;
      }
      void runAnalyze(draft, { openResult: true });
      return;
    }

    if (command === "apply_top_hint") {
      if (!isSiteActive()) return;
      applyHintItem(widgetState.hints[0]);
      return;
    }

    if (command === "switch_mode") {
      const nextMode = settings.mode === "coach" ? "rewrite" : "coach";
      const nextSettings: CoachSettings = { ...settings, mode: nextMode };
      settings = nextSettings;
      lastAnalyzedDraft = "";
      void setStorage({ settings: nextSettings });

      if (isSiteActive() && currentInput && widgetState.phase !== "idle") {
        const draft = readPromptDraft(currentInput);
        if (countWords(draft) >= MIN_DRAFT_WORDS) {
          void runAnalyze(draft, { openResult: widgetState.openPanel === "card" });
          return;
        }
      }
      showTransientTooltip(
        nextMode === "rewrite" ? "Switched to Rewrite mode" : "Switched to Coach mode",
      );
    }
  }

  const handleRuntimeMessage = (message: unknown, sender: { id?: string }) => {
    const runtimeId = chrome?.runtime?.id;
    if (runtimeId && sender.id && sender.id !== runtimeId) {
      return false;
    }
    if (!message || typeof message !== "object") return false;
    const req = message as { type?: unknown; command?: unknown };
    if (req.type === "COMMAND" && typeof req.command === "string") {
      handleExtensionCommand(req.command);
    }
    return false;
  };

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

  window.addEventListener("pointerdown", handleWindowPointerDown, true);
  window.addEventListener("keydown", handleWindowKeyDown, true);
  window.addEventListener("popstate", scheduleSync);
  window.addEventListener("hashchange", scheduleSync);
  chrome?.runtime?.onMessage?.addListener(handleRuntimeMessage);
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
