import Onboarding from "../Onboarding";
import { STEP_LABELS, createInitialState } from "../lib/storage";

const themes = ["light", "dark"] as const;

export default function Gallery() {
  const base = createInitialState();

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
            themes.map((theme) => (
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
                      ...base,
                      onboardingStep: step,
                      settings: { ...base.settings, theme },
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
