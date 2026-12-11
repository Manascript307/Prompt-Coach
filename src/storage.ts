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
export type KeyStatus = "untested" | "success" | "error";
export type PageBackground = "light" | "dark";

export type CoachState = {
  onboardingComplete: boolean;
  step: number;
  apiKey: string;
  keyStatus: KeyStatus;
  level: Level | null;
  autoSuggest: boolean;
  theme: Theme;
  mode: Mode;
  pageBackground: PageBackground;
};

export type PatchState = (patch: Partial<CoachState>) => void;

const STORAGE_KEY = "prompt-coach.v1";

export const initialState: CoachState = {
  onboardingComplete: false,
  step: 0,
  apiKey: "",
  keyStatus: "untested",
  level: null,
  autoSuggest: true,
  theme: "system",
  mode: "coach",
  pageBackground: "light",
};

export function simulatedKeyStatus(key: string): KeyStatus {
  return key.startsWith("AIza") ? "success" : "error";
}

export function loadState(): CoachState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState;

    const stored: Partial<CoachState> = JSON.parse(raw);
    const apiKey = typeof stored.apiKey === "string" ? stored.apiKey : "";
    const keyStatus =
      apiKey !== "" && stored.keyStatus === simulatedKeyStatus(apiKey)
        ? stored.keyStatus
        : "untested";
    const level = LEVELS.find(({ value }) => value === stored.level)?.value ?? null;
    const maxStep = keyStatus !== "success" ? 2 : level === null ? 3 : STEP_LABELS.length - 1;
    const step =
      typeof stored.step === "number" && Number.isInteger(stored.step)
        ? Math.min(Math.max(0, stored.step), maxStep)
        : 0;

    return {
      onboardingComplete: stored.onboardingComplete === true,
      step,
      apiKey,
      keyStatus,
      level,
      autoSuggest: stored.autoSuggest !== false,
      theme: THEMES.find(({ value }) => value === stored.theme)?.value ?? initialState.theme,
      mode: MODES.find(({ value }) => value === stored.mode)?.value ?? initialState.mode,
      pageBackground: stored.pageBackground === "dark" ? "dark" : "light",
    };
  } catch {
    return initialState;
  }
}

export function saveState(state: CoachState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Setup still works for this visit if the preview blocks local storage.
  }
}
