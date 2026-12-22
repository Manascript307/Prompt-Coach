import React, { useEffect, useRef, useState } from "react";
import ReactDOM from "react-dom/client";
import "../index.css";
import Onboarding from "../Onboarding";
import {
  STEP_LABELS,
  clampStepForData,
  createInitialState,
  extractStoragePatch,
  loadCoachState,
  onStorageChange,
  setStorage,
  type CoachState,
  type PatchState,
} from "../lib/storage";
import Settings, { SETTINGS_SECTIONS, type SettingsSection } from "../screens/Settings";
import { Brand } from "../ui";

const DEFAULT_SETTINGS_HASH = "#/settings/api-key";

function parseOnboardingStep(hash: string): number | null {
  const match = /^#\/onboarding\/(\d+)$/.exec(hash);
  if (!match) return null;
  const stepNumber = Number.parseInt(match[1], 10);
  if (!Number.isInteger(stepNumber) || stepNumber < 1 || stepNumber > STEP_LABELS.length) {
    return null;
  }
  return stepNumber - 1;
}

function parseSettingsSection(hash: string): SettingsSection | null {
  if (hash === "#/settings") return "api-key";
  const match = /^#\/settings\/([a-z-]+)$/.exec(hash);
  if (!match) return null;
  return SETTINGS_SECTIONS.find((item) => item.id === match[1])?.id ?? null;
}

function onboardingHash(step: number): string {
  return `#/onboarding/${step + 1}`;
}

function replaceHash(hash: string) {
  if (window.location.hash !== hash) {
    window.history.replaceState(null, "", hash);
  }
}

function OptionsPage() {
  const [state, setState] = useState<CoachState>(createInitialState);
  const [hash, setHash] = useState(() => window.location.hash);
  const [loaded, setLoaded] = useState(false);
  const stateRef = useRef(state);

  const update: PatchState = (patch) => {
    const prev = stateRef.current;
    const next: CoachState = { ...prev, ...patch };
    stateRef.current = next;
    setState(next);

    const storagePatch = extractStoragePatch(patch);
    if (Object.keys(storagePatch).length > 0) {
      void setStorage(storagePatch);
    }

    if (!prev.onboardingComplete && next.onboardingComplete) {
      window.location.hash = DEFAULT_SETTINGS_HASH;
      setHash(DEFAULT_SETTINGS_HASH);
    } else if (!next.onboardingComplete && patch.onboardingStep !== undefined) {
      const target = onboardingHash(next.onboardingStep);
      if (window.location.hash !== target) {
        window.location.hash = target;
      }
      setHash(target);
    }
  };

  useEffect(() => {
    let active = true;

    async function syncFromStorage(isInitial: boolean) {
      const stored = await loadCoachState();
      if (!active) return;

      let nextState = stored;
      let targetHash = window.location.hash;

      if (stored.onboardingComplete) {
        if (!parseSettingsSection(targetHash)) {
          targetHash = DEFAULT_SETTINGS_HASH;
          replaceHash(targetHash);
        }
      } else if (isInitial) {
        const parsed = parseOnboardingStep(targetHash);
        const step =
          parsed === null
            ? stored.onboardingStep
            : clampStepForData({ ...stored, onboardingStep: parsed });
        if (step !== stored.onboardingStep) {
          nextState = { ...stored, onboardingStep: step };
          void setStorage({ onboardingStep: step });
        }
        targetHash = onboardingHash(step);
        replaceHash(targetHash);
      } else {
        targetHash = onboardingHash(stored.onboardingStep);
        replaceHash(targetHash);
      }

      stateRef.current = nextState;
      setState(nextState);
      setHash(targetHash);
      if (isInitial) setLoaded(true);
    }

    void syncFromStorage(true);
    const unsubscribe = onStorageChange(() => {
      void syncFromStorage(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = state.settings.theme;
  }, [state.settings.theme]);

  useEffect(() => {
    const handleHashChange = () => {
      const currentHash = window.location.hash;
      const currentState = stateRef.current;

      if (!loaded) {
        setHash(currentHash);
        return;
      }

      if (currentState.onboardingComplete) {
        if (!parseSettingsSection(currentHash)) {
          replaceHash(DEFAULT_SETTINGS_HASH);
          setHash(DEFAULT_SETTINGS_HASH);
          return;
        }
        setHash(currentHash);
        return;
      }

      const parsed = parseOnboardingStep(currentHash);
      if (parsed === null) {
        const fallback = onboardingHash(currentState.onboardingStep);
        replaceHash(fallback);
        setHash(fallback);
        return;
      }

      const clamped = clampStepForData({ ...currentState, onboardingStep: parsed });
      const validHash = onboardingHash(clamped);
      if (clamped !== parsed) {
        replaceHash(validHash);
      }
      if (clamped !== currentState.onboardingStep) {
        const next = { ...currentState, onboardingStep: clamped };
        stateRef.current = next;
        setState(next);
        void setStorage({ onboardingStep: clamped });
      }
      setHash(validHash);
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, [loaded]);

  if (!loaded) return null;

  const settingsSection = parseSettingsSection(hash) ?? "api-key";

  return (
    <div className="tab-page tab-page--standalone" data-theme={state.settings.theme}>
      <header className="tab-header">
        <Brand />
      </header>
      <main className="tab-main">
        {state.onboardingComplete ? (
          <Settings section={settingsSection} state={state} onChange={update} />
        ) : (
          <Onboarding state={state} onChange={update} />
        )}
      </main>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <OptionsPage />
  </React.StrictMode>,
);
