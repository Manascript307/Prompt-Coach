import { defaultShortcuts, type OnPageShortcutKey, type Shortcuts } from "./storage";

export type BrowserCommandName =
  | "improve_prompt"
  | "apply_top_hint"
  | "switch_mode"
  | "toggle_card";

export type CommandMessage = {
  type: "COMMAND";
  command: string;
};

export const BROWSER_COMMAND_ITEMS: ReadonlyArray<{
  name: BrowserCommandName;
  label: string;
  description: string;
}> = [
  {
    name: "improve_prompt",
    label: "Improve prompt",
    description: "Analyze the draft or open Prompt Coach hints.",
  },
  {
    name: "apply_top_hint",
    label: "Apply top hint",
    description: "Insert the first available hint into your prompt.",
  },
  {
    name: "switch_mode",
    label: "Switch mode",
    description: "Toggle between Coach and Rewrite mode.",
  },
  {
    name: "toggle_card",
    label: "Show or hide card",
    description: "Toggle the Prompt Coach card on or off.",
  },
];

export const ON_PAGE_SHORTCUT_ITEMS: ReadonlyArray<{
  key: OnPageShortcutKey;
  label: string;
  description: string;
}> = [
  {
    key: "nextHint",
    label: "Next hint",
    description: "Move highlight down to the next hint while the card is open.",
  },
  {
    key: "prevHint",
    label: "Previous hint",
    description: "Move highlight up to the previous hint while the card is open.",
  },
  {
    key: "applyHint",
    label: "Apply selected hint",
    description: "Add or insert the currently highlighted hint while the card is open.",
  },
  {
    key: "applyHint1",
    label: "Apply hint 1",
    description: "Quickly add or insert the first hint while the card is open.",
  },
  {
    key: "applyHint2",
    label: "Apply hint 2",
    description: "Quickly add or insert the second hint while the card is open.",
  },
  {
    key: "applyHint3",
    label: "Apply hint 3",
    description: "Quickly add or insert the third hint while the card is open.",
  },
  {
    key: "dismissCard",
    label: "Dismiss card",
    description: "Close the open Prompt Coach card or menu.",
  },
];

const MODIFIER_KEYS = new Set(["Control", "Shift", "Alt", "Meta", "AltGraph", "OS", "Super"]);
const MODIFIER_ORDER = ["Ctrl", "Alt", "Shift", "Meta"] as const;

const NAMED_KEYS: Record<string, string> = {
  arrowdown: "ArrowDown",
  arrowup: "ArrowUp",
  arrowleft: "ArrowLeft",
  arrowright: "ArrowRight",
  down: "ArrowDown",
  up: "ArrowUp",
  left: "ArrowLeft",
  right: "ArrowRight",
  enter: "Enter",
  return: "Enter",
  esc: "Escape",
  escape: "Escape",
  space: "Space",
  spacebar: "Space",
  " ": "Space",
  tab: "Tab",
  backspace: "Backspace",
  delete: "Delete",
  del: "Delete",
  home: "Home",
  end: "End",
  pageup: "PageUp",
  pagedown: "PageDown",
  insert: "Insert",
};

const DISPLAY_KEY_LABELS: Record<string, string> = {
  ArrowDown: "Arrow Down",
  ArrowUp: "Arrow Up",
  ArrowLeft: "Arrow Left",
  ArrowRight: "Arrow Right",
  Escape: "Esc",
};

// Combos claimed by Chrome or OS window management that extensions cannot rely on cleanly.
const RESERVED_COMBOS = new Set([
  "Ctrl+T",
  "Ctrl+W",
  "Ctrl+N",
  "Ctrl+P",
  "Ctrl+H",
  "Ctrl+J",
  "Ctrl+D",
  "Ctrl+F",
  "Ctrl+L",
  "Ctrl+R",
  "Ctrl+U",
  "Ctrl+S",
  "Ctrl+K",
  "Ctrl+E",
  "Ctrl+Q",
  "Ctrl+Tab",
  "Ctrl+Shift+T",
  "Ctrl+Shift+N",
  "Ctrl+Shift+W",
  "Ctrl+Shift+I",
  "Ctrl+Shift+J",
  "Ctrl+Shift+C",
  "Ctrl+Shift+P",
  "Ctrl+Shift+O",
  "Ctrl+Shift+B",
  "Ctrl+Shift+R",
  "Ctrl+Shift+Delete",
  "Ctrl+Shift+Tab",
  "Alt+Tab",
  "Alt+Shift+Tab",
  "Alt+F4",
  "Alt+Space",
  "Alt+Left",
  "Alt+Right",
  "Alt+Home",
  "Alt+D",
  "Alt+E",
  "Alt+F",
  "Alt+Shift+T",
  "Alt+Shift+I",
  "Alt+Shift+B",
  "Alt+Shift+A",
  "Meta+T",
  "Meta+W",
  "Meta+N",
  "Meta+Q",
  "Meta+Tab",
  "F5",
  "F11",
  "F12",
]);

function normalizeKeyToken(token: string): string | null {
  const trimmed = token.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (lower in NAMED_KEYS) return NAMED_KEYS[lower];

  if (/^f([1-9]|1[0-2])$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }

  if (trimmed.length === 1) {
    return /^[a-z]$/i.test(trimmed) ? trimmed.toUpperCase() : trimmed;
  }

  return trimmed;
}

// Converts a stored or Chrome-reported shortcut string into a canonical form such as "Alt+Shift+K".
export function normalizeShortcutCombo(raw: string): string {
  const parts = raw
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 0) return "";

  const modifiers = new Set<string>();
  let mainKey: string | null = null;

  for (const part of parts) {
    const lower = part.toLowerCase();
    if (lower === "ctrl" || lower === "control") {
      modifiers.add("Ctrl");
    } else if (lower === "alt" || lower === "option") {
      modifiers.add("Alt");
    } else if (lower === "shift") {
      modifiers.add("Shift");
    } else if (lower === "meta" || lower === "cmd" || lower === "command" || lower === "macctrl") {
      modifiers.add("Meta");
    } else {
      mainKey = normalizeKeyToken(part);
    }
  }

  if (!mainKey) return "";

  const orderedModifiers = MODIFIER_ORDER.filter((mod) => modifiers.has(mod));
  return [...orderedModifiers, mainKey].join("+");
}

function extractMainKeyFromEvent(event: KeyboardEvent): string | null {
  if (MODIFIER_KEYS.has(event.key)) return null;

  const hasNonShiftModifier = event.ctrlKey || event.altKey || event.metaKey;
  if (hasNonShiftModifier) {
    const digitMatch = /^Digit([0-9])$/.exec(event.code);
    if (digitMatch) return digitMatch[1];
  }

  const lower = event.key.toLowerCase();
  if (lower in NAMED_KEYS) return NAMED_KEYS[lower];
  if (event.code === "Space") return "Space";

  if (/^F([1-9]|1[0-2])$/i.test(event.key)) {
    return event.key.toUpperCase();
  }

  if (/^[a-zA-Z]$/.test(event.key)) {
    return event.key.toUpperCase();
  }

  if (hasNonShiftModifier) {
    const keyMatch = /^Key([A-Z])$/.exec(event.code);
    if (keyMatch) return keyMatch[1];
  }

  if (event.key.length === 1) {
    return event.key;
  }

  return null;
}

// Captures a KeyboardEvent into a canonical shortcut string, or null for bare modifier presses.
export function comboFromKeyboardEvent(event: KeyboardEvent): string | null {
  const mainKey = extractMainKeyFromEvent(event);
  if (!mainKey) return null;

  const parts: string[] = [];
  if (event.ctrlKey) parts.push("Ctrl");
  if (event.altKey) parts.push("Alt");
  if (event.shiftKey) parts.push("Shift");
  if (event.metaKey) parts.push("Meta");
  parts.push(mainKey);
  return parts.join("+");
}

export function matchesShortcut(event: KeyboardEvent, shortcut: string): boolean {
  const pressed = comboFromKeyboardEvent(event);
  if (!pressed) return false;
  return pressed === normalizeShortcutCombo(shortcut);
}

export function formatShortcutCaps(shortcut: string): string[] {
  const normalized = normalizeShortcutCombo(shortcut);
  if (!normalized) return [];
  return normalized.split("+").map((part) => DISPLAY_KEY_LABELS[part] ?? part);
}

function isPlainTypingKey(normalizedCombo: string): boolean {
  const parts = normalizedCombo.split("+");
  const hasModifier = parts.some((part) => part === "Ctrl" || part === "Alt" || part === "Meta");
  if (hasModifier) return false;
  const main = parts[parts.length - 1] ?? "";
  return main === "Space" || main.length === 1;
}

export type ShortcutValidationResult =
  | { ok: true; combo: string; warning?: string }
  | { ok: false; error: string };

// Validates a newly recorded on-page shortcut against sibling actions, Chrome commands, and reserved keys.
export function validateOnPageShortcut(
  combo: string,
  targetKey: OnPageShortcutKey,
  shortcuts: Shortcuts,
  browserShortcuts: ReadonlyArray<{ label: string; shortcut: string }>,
): ShortcutValidationResult {
  const normalized = normalizeShortcutCombo(combo);
  if (!normalized) {
    return {
      ok: false,
      error: "Press a non-modifier key (or add Ctrl or Alt) to set this shortcut.",
    };
  }

  if (RESERVED_COMBOS.has(normalized)) {
    return {
      ok: false,
      error: `${normalized} is reserved by your browser or system. Pick another combination.`,
    };
  }

  if (isPlainTypingKey(normalized)) {
    return {
      ok: false,
      error: `${normalized} needs Ctrl or Alt so regular typing inside the prompt box still works.`,
    };
  }

  for (const item of ON_PAGE_SHORTCUT_ITEMS) {
    if (item.key === targetKey) continue;
    const existing = normalizeShortcutCombo(shortcuts[item.key] || defaultShortcuts[item.key]);
    if (existing === normalized) {
      return {
        ok: false,
        error: `${normalized} is already used for "${item.label}". Pick a different key.`,
      };
    }
  }

  for (const command of browserShortcuts) {
    if (!command.shortcut) continue;
    if (normalizeShortcutCombo(command.shortcut) === normalized) {
      return {
        ok: false,
        error: `${normalized} is already assigned to the "${command.label}" browser shortcut.`,
      };
    }
  }

  if (normalized === "Tab" || normalized === "Shift+Tab") {
    return {
      ok: false,
      error: "Tab navigation cannot be overridden here so keyboard focus stays accessible.",
    };
  }

  return { ok: true, combo: normalized };
}
