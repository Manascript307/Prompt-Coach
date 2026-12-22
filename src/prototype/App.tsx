import { useEffect, useRef, useState } from "react";
import Onboarding from "../Onboarding";
import Popup, { type PopupScreen } from "../Popup";
import {
  clearStorage,
  createInitialState,
  extractStoragePatch,
  loadCoachState,
  setStorage,
  type CoachState,
  type PatchState,
} from "../lib/storage";
import { getDailyUsage, isLimitReached, type DailyUsage } from "../services/usage";
import { Brand, Button, Choices, Icon, Mark } from "../ui";
import Gallery from "./Gallery";
import InPageDemo from "./InPageDemo";
import { PROTOTYPE_USAGE, type PageBackground } from "./services";

const pageBackgrounds = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const;

const popupPreviews = [
  { value: "current", label: "Current state", hash: "#popup" },
  { value: "home", label: "Home", hash: "#popup/home" },
  { value: "finish-setup", label: "Finish setup", hash: "#popup/finish-setup" },
  { value: "limit-reached", label: "Limit reached", hash: "#popup/limit-reached" },
] as const satisfies readonly { value: "current" | PopupScreen; label: string; hash: string }[];

export default function App() {
  const [state, setState] = useState<CoachState>(createInitialState);
  const [loaded, setLoaded] = useState(false);
  const [usage, setUsage] = useState<DailyUsage>(PROTOTYPE_USAGE.normal);
  const [pageBackground, setPageBackground] = useState<PageBackground>("light");
  const [hash, setHash] = useState(() => window.location.hash);

  const popupPreview = popupPreviews.find((preview) => preview.hash === hash);
  const view = popupPreview
    ? "popup"
    : hash === "#gallery"
      ? "gallery"
      : hash === "#in-page"
        ? "in-page"
        : "setup";
  const popupUsage = popupPreview?.value === "limit-reached" ? PROTOTYPE_USAGE.limitReached : usage;
  const popupScreen: PopupScreen =
    popupPreview && popupPreview.value !== "current"
      ? popupPreview.value
      : !state.onboardingComplete
        ? "finish-setup"
        : isLimitReached(popupUsage)
          ? "limit-reached"
          : "home";

  const main = useRef<HTMLElement>(null);
  const previousView = useRef(view);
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
    Promise.all([loadCoachState(), getDailyUsage()]).then(([stored, dailyUsage]) => {
      if (!active) return;
      stateRef.current = stored;
      setState(stored);
      setUsage(dailyUsage);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleHashChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  useEffect(() => {
    if (previousView.current !== view) {
      main.current
        ?.querySelector<HTMLElement>("[data-screen-title]")
        ?.focus({ preventScroll: true });
      previousView.current = view;
    }
  }, [view]);

  function togglePopup() {
    window.location.hash = view === "popup" ? "#setup" : "#popup";
  }

  function reset() {
    const initial = createInitialState();
    stateRef.current = initial;
    setState(initial);
    void clearStorage();
    if (view !== "setup") window.location.hash = "#setup";
  }

  if (!loaded) return null;

  return (
    <div className="prototype" data-theme={pageBackground}>
      <div className="prototype-inner">
        <div className="browser-frame">
          <div className="browser-toolbar" aria-label="Mock browser toolbar">
            <div className="browser-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <div className="browser-address">
              <Icon name="lock" className="neutral-icon" />
              <span>chrome-extension://prompt-coach/{view}</span>
            </div>
            <Button
              className="browser-extension"
              variant="ghost"
              size="compact"
              aria-label="Prompt Coach popup"
              aria-expanded={view === "popup"}
              aria-controls={view === "popup" ? "extension-popup" : undefined}
              onClick={togglePopup}
            >
              <Mark small />
            </Button>
          </div>
          <div className="tab-page" data-theme={state.settings.theme}>
            {view === "popup" ? (
              <main ref={main} className="popup-stage">
                <Popup
                  screen={popupScreen}
                  state={state}
                  usage={popupUsage}
                  onChange={update}
                  setupHref="#setup"
                  onOpenSettings={() => (window.location.hash = "#setup")}
                  onClose={() => (window.location.hash = "#setup")}
                />
              </main>
            ) : (
              <>
                <header className="tab-header">
                  <Brand />
                </header>
                <main
                  ref={main}
                  className={
                    view === "gallery" || view === "in-page"
                      ? "tab-main tab-main--gallery"
                      : "tab-main"
                  }
                >
                  {view === "gallery" ? (
                    <Gallery />
                  ) : view === "in-page" ? (
                    <InPageDemo theme={state.settings.theme} />
                  ) : (
                    <Onboarding state={state} onChange={update} />
                  )}
                </main>
              </>
            )}
          </div>
        </div>
        <aside className="prototype-controls" aria-label="Prototype controls">
          <p className="micro-label">Prototype controls</p>
          <div className="prototype-actions">
            {popupPreview && (
              <Choices
                compact
                label="Popup preview"
                options={popupPreviews}
                value={popupPreview.value}
                onChange={(value) => {
                  const preview = popupPreviews.find((option) => option.value === value);
                  if (preview) window.location.hash = preview.hash;
                }}
              />
            )}
            <Choices
              compact
              label="Page background"
              options={pageBackgrounds}
              value={pageBackground}
              onChange={setPageBackground}
            />
            <Button variant="ghost" size="compact" onClick={reset}>
              Reset to new user
            </Button>
            <Button
              variant="tertiary"
              size="compact"
              aria-pressed={view === "in-page"}
              onClick={() => (window.location.hash = view === "in-page" ? "#setup" : "#in-page")}
            >
              In-page
            </Button>
            <Button
              variant="tertiary"
              size="compact"
              aria-pressed={view === "gallery"}
              onClick={() => (window.location.hash = view === "gallery" ? "#setup" : "#gallery")}
            >
              Gallery
            </Button>
            <Button
              variant="tertiary"
              size="compact"
              aria-pressed={view === "popup"}
              onClick={togglePopup}
            >
              Popup
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}
