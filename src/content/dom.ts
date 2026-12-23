import type { SupportedSite } from "./sites";

const MIN_INPUT_WIDTH = 120;
const MIN_INPUT_HEIGHT = 24;

function isElementVisible(el: HTMLElement): boolean {
  if (!el.isConnected || el.hidden) return false;
  if (el.closest('[aria-hidden="true"]')) return false;

  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
    return false;
  }

  let ancestor: HTMLElement | null = el.parentElement;
  for (let depth = 0; depth < 3 && ancestor; depth++) {
    if (ancestor.hidden) return false;
    if (window.getComputedStyle(ancestor).opacity === "0") return false;
    ancestor = ancestor.parentElement;
  }

  const rect = el.getBoundingClientRect();
  return rect.width >= 8 && rect.height >= 8;
}

function isEditablePromptBox(el: Element): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el.dataset.promptCoachIgnore === "true") return false;
  if (el instanceof HTMLInputElement) return false;
  if (el instanceof HTMLTextAreaElement && (el.disabled || el.readOnly)) return false;
  if (el.getAttribute("aria-disabled") === "true" || el.getAttribute("aria-readonly") === "true") {
    return false;
  }
  if (!isElementVisible(el)) return false;

  const rect = el.getBoundingClientRect();
  return rect.width >= MIN_INPUT_WIDTH && rect.height >= MIN_INPUT_HEIGHT;
}

function scorePromptCandidate(el: HTMLElement): number {
  const rect = el.getBoundingClientRect();
  const viewportHeight = Math.max(window.innerHeight, 1);
  const nearBottomBonus = rect.bottom >= viewportHeight * 0.45 ? 10000 : 0;
  const bottomScore = Math.min(rect.bottom, viewportHeight) * 5;
  const widthScore = Math.min(rect.width, 900);
  return nearBottomBonus + bottomScore + widthScore;
}

// Finds the main prompt input: tries site-specific selectors first, then generic visible boxes near the bottom.
export function findPromptInput(site: SupportedSite | null): HTMLElement | null {
  if (site?.inputSelectors) {
    for (const selector of site.inputSelectors) {
      const candidates = document.querySelectorAll(selector);
      for (const node of candidates) {
        if (isEditablePromptBox(node)) return node;
      }
    }
  }

  const generic = document.querySelectorAll('textarea, [contenteditable="true"], [role="textbox"]');
  let best: HTMLElement | null = null;
  let bestScore = -1;

  for (const node of generic) {
    if (!isEditablePromptBox(node)) continue;
    // Skip nested editable nodes inside an already-editable parent.
    if (node.parentElement?.closest('[contenteditable="true"]')) continue;

    const score = scorePromptCandidate(node);
    if (score > bestScore) {
      bestScore = score;
      best = node;
    }
  }

  return best;
}

export function findComposerScope(input: HTMLElement): HTMLElement {
  const form = input.closest("form, input-area-v2");
  if (form instanceof HTMLElement) return form;

  let current: HTMLElement | null = input.parentElement;
  let best: HTMLElement = input.parentElement ?? input;

  for (let depth = 0; depth < 6 && current && current !== document.body; depth++) {
    const rect = current.getBoundingClientRect();
    if (rect.height > window.innerHeight * 0.55) break;
    best = current;
    current = current.parentElement;
  }

  return best;
}

function isUsableSendButton(node: Element, input: HTMLElement): node is HTMLElement {
  if (!(node instanceof HTMLElement)) return false;
  if (node.closest("[data-prompt-coach-host]")) return false;
  if (node.contains(input)) return false;
  return isElementVisible(node);
}

// Finds the send button inside the composer: tries site-specific selectors first, then generic submit/send buttons.
export function findSendButton(input: HTMLElement, site: SupportedSite | null): HTMLElement | null {
  const scope = findComposerScope(input);

  if (site?.sendSelectors) {
    for (const selector of site.sendSelectors) {
      const match = scope.querySelector(selector);
      if (match && isUsableSendButton(match, input)) return match;
    }
  }

  const genericSelectors = [
    'button[type="submit"]',
    'button[aria-label*="send" i]',
    'button[data-testid*="send" i]',
  ];

  for (const selector of genericSelectors) {
    const match = scope.querySelector(selector);
    if (match && isUsableSendButton(match, input)) return match;
  }

  return null;
}

export type EmptyActionPlacement = {
  container: HTMLElement;
  before: HTMLElement | null;
};

function isHorizontalFlexContainer(el: HTMLElement): boolean {
  const style = window.getComputedStyle(el);
  if (style.display !== "flex" && style.display !== "inline-flex") return false;
  return !style.flexDirection.startsWith("column");
}

function isFixedSingleSlot(el: HTMLElement): boolean {
  const style = window.getComputedStyle(el);
  const maxWidth = Number.parseFloat(style.maxWidth);
  if (Number.isFinite(maxWidth) && maxWidth <= 48) return true;
  return el.getBoundingClientRect().width <= 44 && style.overflow === "hidden";
}

function resolveActionRowPlacement(
  actionButton: HTMLElement,
  scope: HTMLElement,
  input: HTMLElement,
  site: SupportedSite | null,
): EmptyActionPlacement | null {
  let child: HTMLElement = actionButton;
  let parent: HTMLElement | null = actionButton.parentElement;
  let best: EmptyActionPlacement | null = null;

  for (
    let depth = 0;
    depth < 4 &&
    parent &&
    parent !== document.body &&
    scope.contains(parent) &&
    !parent.contains(input);
    depth++
  ) {
    if (isHorizontalFlexContainer(parent) && !isFixedSingleSlot(parent)) {
      best = { container: parent, before: child };
      if (site?.actionRowSelectors?.some((selector) => parent!.matches(selector))) {
        return best;
      }
    }
    child = parent;
    parent = parent.parentElement;
  }

  if (best) return best;

  const fallbackParent = actionButton.parentElement;
  if (fallbackParent && scope.contains(fallbackParent)) {
    if (isHorizontalFlexContainer(fallbackParent) && !isFixedSingleSlot(fallbackParent)) {
      return { container: fallbackParent, before: actionButton };
    }
    const grandParent = fallbackParent.parentElement;
    if (
      grandParent &&
      scope.contains(grandParent) &&
      isHorizontalFlexContainer(grandParent) &&
      !isFixedSingleSlot(grandParent)
    ) {
      return { container: grandParent, before: fallbackParent };
    }
  }

  return null;
}

// Finds the composer's horizontal action row when the send button is absent (empty state).
export function findEmptyActionPlacement(
  input: HTMLElement,
  site: SupportedSite | null,
): EmptyActionPlacement | null {
  const scope = findComposerScope(input);
  const genericActionSelectors = [
    'button[data-testid*="speech" i]',
    'button[data-testid*="voice" i]',
    'button[aria-label*="microphone" i]',
    'button[aria-label*="dictate" i]',
    'button[aria-label*="voice" i]',
  ];

  const candidateSelectors = [...(site?.actionSelectors ?? []), ...genericActionSelectors];
  for (const selector of candidateSelectors) {
    const matches = scope.querySelectorAll(selector);
    for (const match of matches) {
      if (isUsableSendButton(match, input)) {
        const placement = resolveActionRowPlacement(match, scope, input, site);
        if (placement) return placement;
      }
    }
  }

  const rowSelectors = [
    ...(site?.actionRowSelectors ?? []),
    '[class*="trailing" i]',
    '[class*="actions" i]',
    '[class*="toolbar" i]',
  ];
  for (const selector of rowSelectors) {
    const candidates = scope.querySelectorAll(selector);
    for (const row of candidates) {
      if (!(row instanceof HTMLElement)) continue;
      if (row.contains(input) || !isElementVisible(row)) continue;
      if (!isHorizontalFlexContainer(row) || isFixedSingleSlot(row)) continue;
      const hasButton = Array.from(row.querySelectorAll("button")).some((btn) =>
        isUsableSendButton(btn, input),
      );
      if (hasButton) {
        return { container: row, before: null };
      }
    }
  }

  return null;
}

// Reads ONLY the matched prompt box text (never any other field on the page).
export function readPromptDraft(input: HTMLElement): string {
  if (input instanceof HTMLTextAreaElement) {
    return input.value;
  }
  return input.innerText || input.textContent || "";
}

function moveCaretToEnd(element: HTMLElement) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(element);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

// Writes selected hint text into either a textarea or contenteditable box.
export function insertTextIntoPromptBox(input: HTMLElement, addition: string): boolean {
  const trimmedAddition = addition.trim();
  if (!trimmedAddition) return false;

  const current = readPromptDraft(input);
  const separator = current.length === 0 || /\s$/.test(current) ? "" : "\n";
  const textToInsert = `${separator}${trimmedAddition}`;

  if (input instanceof HTMLTextAreaElement) {
    const nextValue = `${current}${textToInsert}`;
    const descriptor = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      "value",
    );
    descriptor?.set?.call(input, nextValue);
    input.focus();
    input.setSelectionRange(nextValue.length, nextValue.length);
    try {
      input.dispatchEvent(
        new InputEvent("input", {
          bubbles: true,
          data: textToInsert,
          inputType: "insertText",
        }),
      );
    } catch {
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  input.focus();
  moveCaretToEnd(input);

  let inserted = false;
  try {
    inserted = document.execCommand("insertText", false, textToInsert);
  } catch {
    inserted = false;
  }

  if (!inserted) {
    try {
      const dataTransfer = new DataTransfer();
      dataTransfer.setData("text/plain", textToInsert);
      const pasteEvent = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dataTransfer,
      });
      inserted = input.dispatchEvent(pasteEvent);
    } catch {
      inserted = false;
    }
  }

  if (!inserted) {
    input.append(document.createTextNode(textToInsert));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }

  return true;
}
