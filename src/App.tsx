import { useEffect, useRef, useState } from "react";
import Onboarding from "./Onboarding";
import Popup, { type PopupScreen } from "./Popup";
import { initialState, loadState, saveState, STEP_LABELS, type PatchState } from "./storage";
import { Brand, Button, Choices, Icon, Mark } from "./ui";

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

function Gallery() {
  return (
    <div className="gallery">
      <header className="gallery-heading">
        <h1 className="page-title" data-screen-title tabIndex={-1}>
          Onboarding gallery
        </h1>
        <p className="screen-description">All six setup screens in light and dark.</p>
      </header>
      <div
        className="gallery-scroll"
        role="region"
        aria-label="Side-by-side theme previews"
        tabIndex={0}
      >
        <div className="gallery-grid">
          <p className="micro-label">Light</p>
          <p className="micro-label">Dark</p>
          {STEP_LABELS.flatMap((label, step) =>
            pageBackgrounds.map(({ value: theme }) => (
              <article
                data-theme={theme}
                className="gallery-preview"
                aria-label={`${label} in ${theme} theme`}
                key={`${step}-${theme}`}
              >
                <div inert>
                  <Onboarding
                    moveFocus={false}
                    state={{
                      ...initialState,
                      step,
                      theme,
                      apiKey: step > 2 ? "AIza-demo" : "",
                      keyStatus: step > 2 ? "success" : "untested",
                      level: step > 3 ? "getting-there" : null,
                    }}
                    onChange={() => {}}
                  />
                </div>
              </article>
            )),
          )}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [state, setState] = useState(loadState);
  const [hash, setHash] = useState(() => window.location.hash);
  const popupPreview = popupPreviews.find((preview) => preview.hash === hash);
  const view = popupPreview ? "popup" : hash === "#gallery" ? "gallery" : "setup";
  const popupScreen =
    popupPreview && popupPreview.value !== "current"
      ? popupPreview.value
      : state.onboardingComplete
        ? "home"
        : "finish-setup";
  const main = useRef<HTMLElement>(null);
  const previousView = useRef(view);
  const update: PatchState = (patch) => setState((current) => ({ ...current, ...patch }));

  useEffect(() => saveState(state), [state]);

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
    setState(initialState);
    if (view !== "setup") window.location.hash = "#setup";
  }

  return (
    <div className="prototype" data-theme={state.pageBackground}>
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
          <div className="tab-page" data-theme={state.theme}>
            {view === "popup" ? (
              <main ref={main} className="popup-stage">
                <Popup
                  screen={popupScreen}
                  state={state}
                  onChange={update}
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
                  className={view === "gallery" ? "tab-main tab-main--gallery" : "tab-main"}
                >
                  {view === "gallery" ? (
                    <Gallery />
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
              value={state.pageBackground}
              onChange={(pageBackground) => update({ pageBackground })}
            />
            <Button variant="ghost" size="compact" onClick={reset}>
              Reset to new user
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
