import React, { useEffect, useRef, useState } from "react";
import ReactDOM from "react-dom/client";
import "../index.css";
import Popup, { type PopupScreen } from "../Popup";
import {
  createInitialState,
  extractStoragePatch,
  loadCoachState,
  onStorageChange,
  setStorage,
  type CoachState,
  type PatchState,
} from "../lib/storage";
import {
  DEFAULT_DAILY_LIMIT,
  getDailyUsage,
  isLimitReached,
  type DailyUsage,
} from "../services/usage";

function openOptionsPage() {
  if (typeof chrome !== "undefined" && chrome.runtime?.openOptionsPage) {
    chrome.runtime.openOptionsPage();
    return;
  }
  window.open("./options.html", "_blank", "noopener");
}

function PopupEntry() {
  const [state, setState] = useState<CoachState>(createInitialState);
  const [usage, setUsage] = useState<DailyUsage>({ used: 0, limit: DEFAULT_DAILY_LIMIT });
  const [loaded, setLoaded] = useState(false);
  const stateRef = useRef(state);

  const update: PatchState = (patch) => {
    const next = { ...stateRef.current, ...patch };
    stateRef.current = next;
    setState(next);

    const storagePatch = extractStoragePatch(patch);
    if (Object.keys(storagePatch).length > 0) {
      void setStorage(storagePatch);
    }
  };

  useEffect(() => {
    let active = true;

    async function refresh() {
      const [stored, dailyUsage] = await Promise.all([loadCoachState(), getDailyUsage()]);
      if (!active) return;
      stateRef.current = stored;
      setState(stored);
      setUsage(dailyUsage);
      setLoaded(true);
    }

    void refresh();
    const unsubscribe = onStorageChange(() => {
      void refresh();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = state.settings.theme;
  }, [state.settings.theme]);

  if (!loaded) return null;

  const screen: PopupScreen = !state.onboardingComplete
    ? "finish-setup"
    : isLimitReached(usage)
      ? "limit-reached"
      : "home";

  return (
    <Popup
      screen={screen}
      state={state}
      usage={usage}
      onChange={update}
      onOpenSetup={openOptionsPage}
      onOpenSettings={openOptionsPage}
      onClose={() => window.close()}
    />
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <PopupEntry />
  </React.StrictMode>,
);
