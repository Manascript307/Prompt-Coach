export const LEVELS = [
  { value: "new", label: "New to it", description: "I often don't know what to write" },
  { value: "getting-there", label: "Getting there", description: "I know the basics" },
  {
    value: "confident",
    label: "Confident",
    description: "I only want a nudge when something is missing",
  },
] as const;

export const THEMES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
] as const;

export const MODES = [
  { value: "rewrite", label: "Do it for me" },
  { value: "coach", label: "Coach me" },
] as const;

export const HINT_AMOUNTS = ["concise", "balanced", "detailed"] as const;

export const DAILY_LIMIT = 10;

export const STEP_LABELS = [
  "Welcome",
  "The icon",
  "Gemini key",
  "Skill level",
  "Preferences",
  "All set",
] as const;

export type Theme = (typeof THEMES)[number]["value"];
export type Level = (typeof LEVELS)[number]["value"];
export type Mode = (typeof MODES)[number]["value"];
export type HintAmount = (typeof HINT_AMOUNTS)[number];
export type KeyStatus = "untested" | "success" | "error";

export type CoachSettings = {
  autoSuggest: boolean;
  waitMs: number;
  hintAmount: HintAmount;
  sites: Record<string, boolean>;
  theme: Theme;
  mode: Mode;
};

export type Shortcuts = {
  nextHint: string;
  prevHint: string;
  applyHint: string;
  applyHint1: string;
  applyHint2: string;
  applyHint3: string;
  dismissCard: string;
};

export type OnPageShortcutKey = keyof Shortcuts;

export type ProgressEntry = {
  date: string;
  score: number;
};

export type ProgressData = {
  score: number;
  history: ProgressEntry[];
};

export type UsageData = {
  date: string;
  count: number;
};

export type StorageData = {
  onboardingComplete: boolean;
  onboardingStep: number;
  apiKey: string;
  level: Level | null;
  settings: CoachSettings;
  shortcuts: Shortcuts;
  progress: ProgressData;
  usage: UsageData;
};

export type StorageKey = keyof StorageData;

export type CoachState = StorageData & {
  keyStatus: KeyStatus;
};

export type PatchState = (patch: Partial<CoachState>) => void;

const STORAGE_KEYS: readonly StorageKey[] = [
  "onboardingComplete",
  "onboardingStep",
  "apiKey",
  "level",
  "settings",
  "shortcuts",
  "progress",
  "usage",
];

const LOCAL_PREFIX = "prompt-coach.";

export function getTodayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export const defaultSettings: CoachSettings = {
  autoSuggest: true,
  waitMs: 1200,
  hintAmount: "balanced",
  sites: {},
  theme: "system",
  mode: "coach",
};

export const defaultShortcuts: Shortcuts = {
  nextHint: "ArrowDown",
  prevHint: "ArrowUp",
  applyHint: "Enter",
  applyHint1: "Alt+1",
  applyHint2: "Alt+2",
  applyHint3: "Alt+3",
  dismissCard: "Escape",
};

export const defaultProgress: ProgressData = {
  score: 0,
  history: [],
};

export function createInitialStorage(today = getTodayDate()): StorageData {
  return {
    onboardingComplete: false,
    onboardingStep: 0,
    apiKey: "",
    level: null,
    settings: { ...defaultSettings, sites: {} },
    shortcuts: { ...defaultShortcuts },
    progress: { ...defaultProgress, history: [] },
    usage: { date: today, count: 0 },
  };
}

export function createInitialState(today = getTodayDate()): CoachState {
  return {
    ...createInitialStorage(today),
    keyStatus: "untested",
  };
}

function getChromeLocal() {
  return typeof chrome !== "undefined" ? (chrome.storage?.local ?? null) : null;
}

function normalizeSettings(raw: unknown): CoachSettings {
  if (!raw || typeof raw !== "object") return { ...defaultSettings, sites: {} };
  const s = raw as Partial<CoachSettings>;

  const sites: Record<string, boolean> = {};
  if (s.sites && typeof s.sites === "object") {
    for (const [host, enabled] of Object.entries(s.sites)) {
      if (typeof enabled === "boolean") sites[host] = enabled;
    }
  }

  return {
    autoSuggest: s.autoSuggest !== false,
    waitMs:
      typeof s.waitMs === "number" && Number.isFinite(s.waitMs) && s.waitMs >= 0
        ? s.waitMs
        : defaultSettings.waitMs,
    hintAmount: HINT_AMOUNTS.includes(s.hintAmount as HintAmount)
      ? (s.hintAmount as HintAmount)
      : defaultSettings.hintAmount,
    sites,
    theme: THEMES.find(({ value }) => value === s.theme)?.value ?? defaultSettings.theme,
    mode: MODES.find(({ value }) => value === s.mode)?.value ?? defaultSettings.mode,
  };
}

function readShortcutValue(raw: unknown, fallback: string): string {
  return typeof raw === "string" && raw.trim() !== "" ? raw.trim() : fallback;
}

function normalizeShortcuts(raw: unknown): Shortcuts {
  if (!raw || typeof raw !== "object") return { ...defaultShortcuts };
  const s = raw as Partial<Record<OnPageShortcutKey, unknown>>;
  return {
    nextHint: readShortcutValue(s.nextHint, defaultShortcuts.nextHint),
    prevHint: readShortcutValue(s.prevHint, defaultShortcuts.prevHint),
    applyHint: readShortcutValue(s.applyHint, defaultShortcuts.applyHint),
    applyHint1: readShortcutValue(s.applyHint1, defaultShortcuts.applyHint1),
    applyHint2: readShortcutValue(s.applyHint2, defaultShortcuts.applyHint2),
    applyHint3: readShortcutValue(s.applyHint3, defaultShortcuts.applyHint3),
    dismissCard: readShortcutValue(s.dismissCard, defaultShortcuts.dismissCard),
  };
}

function normalizeProgress(raw: unknown): ProgressData {
  if (!raw || typeof raw !== "object") return { ...defaultProgress, history: [] };
  const p = raw as Partial<ProgressData>;
  const history = Array.isArray(p.history)
    ? p.history.filter(
        (entry): entry is ProgressEntry =>
          Boolean(entry) &&
          typeof entry === "object" &&
          typeof (entry as ProgressEntry).date === "string" &&
          typeof (entry as ProgressEntry).score === "number" &&
          Number.isFinite((entry as ProgressEntry).score),
      )
    : [];

  return {
    score: typeof p.score === "number" && Number.isFinite(p.score) ? p.score : 0,
    history,
  };
}

function normalizeUsage(raw: unknown, today = getTodayDate()): UsageData {
  if (!raw || typeof raw !== "object") return { date: today, count: 0 };
  const u = raw as Partial<UsageData>;
  if (u.date !== today) return { date: today, count: 0 };
  return {
    date: today,
    count: typeof u.count === "number" && Number.isInteger(u.count) && u.count >= 0 ? u.count : 0,
  };
}

function normalizeStep(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isInteger(raw)) return 0;
  return Math.min(Math.max(0, raw), STEP_LABELS.length - 1);
}

function normalizeKey<K extends StorageKey>(key: K, raw: unknown): StorageData[K] {
  switch (key) {
    case "onboardingComplete":
      return (raw === true) as StorageData[K];
    case "onboardingStep":
      return normalizeStep(raw) as StorageData[K];
    case "apiKey":
      return (typeof raw === "string" ? raw : "") as StorageData[K];
    case "level":
      return (LEVELS.find(({ value }) => value === raw)?.value ?? null) as StorageData[K];
    case "settings":
      return normalizeSettings(raw) as StorageData[K];
    case "shortcuts":
      return normalizeShortcuts(raw) as StorageData[K];
    case "progress":
      return normalizeProgress(raw) as StorageData[K];
    case "usage":
      return normalizeUsage(raw) as StorageData[K];
  }
}

export function clampStepForData(
  data: Pick<StorageData, "onboardingStep" | "apiKey" | "level">,
): number {
  const maxStep = data.apiKey === "" ? 2 : data.level === null ? 3 : STEP_LABELS.length - 1;
  return Math.min(Math.max(0, data.onboardingStep), maxStep);
}

// Derive whether the saved key was already accepted so step refreshes stay unlocked.
export function deriveKeyStatus(
  data: Pick<StorageData, "apiKey" | "onboardingStep" | "onboardingComplete">,
): KeyStatus {
  if (data.apiKey !== "" && (data.onboardingComplete || data.onboardingStep > 2)) {
    return "success";
  }
  return "untested";
}

export function extractStoragePatch(patch: Partial<CoachState>): Partial<StorageData> {
  const out: Partial<StorageData> = {};
  for (const key of STORAGE_KEYS) {
    if (key in patch && patch[key] !== undefined) {
      (out as Record<StorageKey, unknown>)[key] = patch[key];
    }
  }
  return out;
}

function readLocalKey(key: StorageKey): unknown {
  try {
    const raw = window.localStorage.getItem(`${LOCAL_PREFIX}${key}`);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function writeLocalEntries(values: Partial<StorageData>): void {
  try {
    for (const [key, value] of Object.entries(values)) {
      if (value !== undefined) {
        window.localStorage.setItem(`${LOCAL_PREFIX}${key}`, JSON.stringify(value));
      }
    }
  } catch {
    // Ignore storage errors when localStorage is blocked.
  }
}

// Reads one or more typed keys from chrome.storage.local (or localStorage in dev).
export async function getStorage<K extends StorageKey>(keys: K[]): Promise<Pick<StorageData, K>> {
  const chromeLocal = getChromeLocal();
  const raw: Partial<Record<StorageKey, unknown>> = {};

  if (chromeLocal) {
    await new Promise<void>((resolve) => {
      try {
        chromeLocal.get(keys, (items) => {
          if (!chrome?.runtime?.lastError && items) {
            for (const key of keys) raw[key] = items[key];
          }
          resolve();
        });
      } catch {
        resolve();
      }
    });
  } else {
    for (const key of keys) raw[key] = readLocalKey(key);
  }

  const picked = {} as Pick<StorageData, K>;
  for (const key of keys) {
    picked[key] = normalizeKey(key, raw[key]);
  }
  return picked;
}

export async function getAllStorage(): Promise<StorageData> {
  const data = await getStorage([...STORAGE_KEYS]);
  return {
    ...data,
    onboardingStep: clampStepForData(data),
  };
}

export async function loadCoachState(): Promise<CoachState> {
  const data = await getAllStorage();
  return {
    ...data,
    keyStatus: deriveKeyStatus(data),
  };
}

// Writes one or more typed keys to chrome.storage.local (or localStorage in dev).
export async function setStorage(values: Partial<StorageData>): Promise<void> {
  const chromeLocal = getChromeLocal();
  if (chromeLocal) {
    return new Promise((resolve) => {
      try {
        chromeLocal.set(values as Record<string, unknown>, () => resolve());
      } catch {
        resolve();
      }
    });
  }

  writeLocalEntries(values);
}

// Clears all saved keys back to defaults.
export async function clearStorage(): Promise<void> {
  const chromeLocal = getChromeLocal();
  if (chromeLocal) {
    return new Promise((resolve) => {
      try {
        chromeLocal.remove([...STORAGE_KEYS], () => resolve());
      } catch {
        resolve();
      }
    });
  }

  try {
    for (const key of STORAGE_KEYS) {
      window.localStorage.removeItem(`${LOCAL_PREFIX}${key}`);
    }
  } catch {
    // Ignore storage errors when localStorage is blocked.
  }
}

// Subscribes to storage updates from other extension tabs or the popup.
export function onStorageChange(listener: (changedKeys: StorageKey[]) => void): () => void {
  const chromeOnChanged = typeof chrome !== "undefined" ? chrome.storage?.onChanged : undefined;

  if (chromeOnChanged) {
    const handler = (changes: Record<string, unknown>, areaName: string) => {
      if (areaName !== "local") return;
      const changedKeys = STORAGE_KEYS.filter((key) => key in changes);
      if (changedKeys.length > 0) {
        listener(changedKeys);
      }
    };
    chromeOnChanged.addListener(handler);
    return () => chromeOnChanged.removeListener(handler);
  }

  const handleWindowStorage = (event: StorageEvent) => {
    if (!event.key) {
      listener([...STORAGE_KEYS]);
      return;
    }
    if (event.key.startsWith(LOCAL_PREFIX)) {
      const candidate = event.key.slice(LOCAL_PREFIX.length) as StorageKey;
      if (STORAGE_KEYS.includes(candidate)) {
        listener([candidate]);
      }
    }
  };
  window.addEventListener("storage", handleWindowStorage);
  return () => window.removeEventListener("storage", handleWindowStorage);
}
