import { MODES, STEP_LABELS, type CoachState, type PatchState } from "./lib/storage";
import type { DailyUsage } from "./services/usage";
import { Brand, Button, Choices, Icon, KeyCaps, ScreenHeading, Toggle } from "./ui";

export type PopupScreen = "home" | "finish-setup" | "limit-reached";

const GEMINI_URL = "https://gemini.google.com/";

function Home({
  state,
  usage,
  onChange,
}: {
  state: CoachState;
  usage: DailyUsage;
  onChange: PatchState;
}) {
  const remaining = Math.max(0, usage.limit - usage.used);

  return (
    <>
      <div className="popup-intro">
        <div className="popup-status-row">
          <p className="popup-status">
            <span className="popup-status-dot" aria-hidden="true" />
            Ready to coach
          </p>
          <span className="progress-caption">
            {remaining} of {usage.limit} left today
          </span>
        </div>
        <ScreenHeading title="Ready when you are">
          Start writing in an AI chat, then click the Prompt Coach icon beside the send button.
        </ScreenHeading>
      </div>
      <div className="preference-groups popup-preferences">
        <div className="preference-group">
          <Toggle
            label="Auto suggest"
            description="Get hints when you pause typing."
            checked={state.settings.autoSuggest}
            onChange={(autoSuggest) => onChange({ settings: { ...state.settings, autoSuggest } })}
          />
        </div>
        <div className="preference-group">
          <Choices
            label="Coaching mode"
            description="Choose a rewrite or one hint at a time."
            options={MODES}
            value={state.settings.mode}
            onChange={(mode) => onChange({ settings: { ...state.settings, mode } })}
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

function LimitReached({ usage }: { usage: DailyUsage }) {
  return (
    <>
      <div className="popup-intro popup-intro--limit">
        <span className="popup-limit-icon">
          <Icon name="dailyLimit" />
        </span>
        <p className="micro-label popup-eyebrow">Daily free limit reached</p>
        <ScreenHeading title="That’s today’s coaching complete">
          Your {usage.limit} free suggestions reset tomorrow. You can keep writing—Prompt Coach will
          stay out of the way.
        </ScreenHeading>
      </div>
      <div className="popup-summary">
        <div className="popup-summary-row">
          <strong>Daily suggestions</strong>
          <span className="progress-caption">
            {usage.used} / {usage.limit} used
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
  usage,
  onChange,
  onClose,
  onOpenSetup,
  onOpenSettings,
  setupHref,
}: {
  screen: PopupScreen;
  state: CoachState;
  usage: DailyUsage;
  onChange: PatchState;
  onClose: () => void;
  onOpenSetup?: () => void;
  onOpenSettings?: () => void;
  setupHref?: string;
}) {
  const step = state.onboardingComplete ? 0 : state.onboardingStep;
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
        <div className="popup-header-actions">
          {(onOpenSettings || setupHref) &&
            (onOpenSettings ? (
              <Button variant="ghost" size="compact" onClick={onOpenSettings}>
                Settings
              </Button>
            ) : (
              <Button variant="ghost" size="compact" href={setupHref!}>
                Settings
              </Button>
            ))}
          <Button variant="ghost" size="compact" onClick={onClose} aria-label="Close popup">
            Close
          </Button>
        </div>
      </header>
      <div className="popup-content">
        {screen === "home" && <Home state={state} usage={usage} onChange={onChange} />}
        {screen === "finish-setup" && <FinishSetup step={step} />}
        {screen === "limit-reached" && <LimitReached usage={usage} />}
      </div>
      <footer className="popup-footer">
        {screen === "finish-setup" ? (
          setupHref ? (
            <Button href={setupHref} icon="forward">
              {setupLabel}
            </Button>
          ) : (
            <Button onClick={onOpenSetup} icon="forward">
              {setupLabel}
            </Button>
          )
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
