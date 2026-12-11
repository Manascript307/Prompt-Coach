import { MODES, STEP_LABELS, type CoachState, type PatchState } from "./storage";
import { Brand, Button, Choices, Icon, KeyCaps, ScreenHeading, Toggle } from "./ui";

export type PopupScreen = "home" | "finish-setup" | "limit-reached";

const GEMINI_URL = "https://gemini.google.com/";
const DAILY_SUGGESTIONS = 10;

function Home({ state, onChange }: { state: CoachState; onChange: PatchState }) {
  return (
    <>
      <div className="popup-intro">
        <p className="popup-status">
          <span className="popup-status-dot" aria-hidden="true" />
          Ready to coach
        </p>
        <ScreenHeading title="Ready when you are">
          Start writing in an AI chat, then click the Prompt Coach icon beside the send button.
        </ScreenHeading>
      </div>
      <div className="preference-groups popup-preferences">
        <div className="preference-group">
          <Toggle
            label="Auto suggest"
            description="Get hints when you pause typing."
            checked={state.autoSuggest}
            onChange={(autoSuggest) => onChange({ autoSuggest })}
          />
        </div>
        <div className="preference-group">
          <Choices
            label="Coaching mode"
            description="Choose a rewrite or one hint at a time."
            options={MODES}
            value={state.mode}
            onChange={(mode) => onChange({ mode })}
          />
        </div>
      </div>
    </>
  );
}

function FinishSetup({ step }: { step: number }) {
  return (
    <>
      <div className="popup-intro">
        <p className="micro-label popup-eyebrow">Getting started</p>
        <ScreenHeading title="Finish setting up">
          Connect Gemini and choose how you’d like Prompt Coach to help you write better prompts.
        </ScreenHeading>
      </div>
      <div className="popup-summary">
        <div className="popup-summary-row">
          <strong>Setup progress</strong>
          <span className="progress-caption">
            Step {step + 1} of {STEP_LABELS.length}
          </span>
        </div>
        <div className="popup-step-track" aria-hidden="true">
          {STEP_LABELS.map((label, index) => (
            <span
              key={label}
              data-state={index < step ? "done" : index === step ? "current" : "next"}
            />
          ))}
        </div>
        <p className="popup-summary-detail">Current step: {STEP_LABELS[step]}</p>
      </div>
      <div className="popup-privacy">
        <Icon name="lock" className="neutral-icon" />
        <p>Your Gemini API key stays in this browser.</p>
      </div>
    </>
  );
}

function LimitReached() {
  return (
    <>
      <div className="popup-intro popup-intro--limit">
        <span className="popup-limit-icon">
          <Icon name="dailyLimit" />
        </span>
        <p className="micro-label popup-eyebrow">Daily free limit reached</p>
        <ScreenHeading title="That’s today’s coaching complete">
          Your {DAILY_SUGGESTIONS} free suggestions reset tomorrow. You can keep writing—Prompt
          Coach will stay out of the way.
        </ScreenHeading>
      </div>
      <div className="popup-summary">
        <div className="popup-summary-row">
          <strong>Daily suggestions</strong>
          <span className="progress-caption">
            {DAILY_SUGGESTIONS} / {DAILY_SUGGESTIONS} used
          </span>
        </div>
        <div className="popup-limit-track" aria-hidden="true" />
      </div>
    </>
  );
}

export default function Popup({
  screen,
  state,
  onChange,
  onClose,
}: {
  screen: PopupScreen;
  state: CoachState;
  onChange: PatchState;
  onClose: () => void;
}) {
  const step = state.onboardingComplete ? 0 : state.step;
  const setupLabel = state.onboardingComplete
    ? "View setup"
    : step === 0
      ? "Start setup"
      : "Continue setup";

  return (
    <section
      className="extension-popup"
      id="extension-popup"
      data-popup-screen={screen}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <header className="popup-header">
        <Brand small />
        <Button variant="ghost" size="compact" onClick={onClose} aria-label="Close popup">
          Close
        </Button>
      </header>
      <div className="popup-content">
        {screen === "home" && <Home state={state} onChange={onChange} />}
        {screen === "finish-setup" && <FinishSetup step={step} />}
        {screen === "limit-reached" && <LimitReached />}
      </div>
      <footer className="popup-footer">
        {screen === "finish-setup" ? (
          <Button href="#setup" icon="forward">
            {setupLabel}
          </Button>
        ) : (
          <Button
            href={GEMINI_URL}
            target="_blank"
            rel="noopener noreferrer"
            variant={screen === "limit-reached" ? "tertiary" : "primary"}
            icon="forward"
          >
            {screen === "limit-reached" ? "Keep writing in Gemini" : "Open Gemini"}
          </Button>
        )}
        {screen === "home" ? (
          <div className="popup-footer-note">
            <span>Open the coach</span>
            <KeyCaps keys={["Alt", "Shift", "P"]} />
          </div>
        ) : (
          <p className="popup-footer-note">Free and open source</p>
        )}
      </footer>
    </section>
  );
}
