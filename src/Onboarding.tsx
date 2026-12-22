import { useEffect, useRef } from "react";
import AllSet from "./screens/AllSet";
import GeminiKey from "./screens/GeminiKey";
import MeetTheIcon from "./screens/MeetTheIcon";
import Preferences from "./screens/Preferences";
import SelfRating from "./screens/SelfRating";
import Welcome from "./screens/Welcome";
import { STEP_LABELS, type CoachState, type PatchState } from "./lib/storage";
import { Button, ProgressIndicator } from "./ui";

export default function Onboarding({
  state,
  onChange,
  moveFocus = true,
}: {
  state: CoachState;
  onChange: PatchState;
  moveFocus?: boolean;
}) {
  const { onboardingComplete, onboardingStep, keyStatus, level } = state;
  const page = useRef<HTMLDivElement>(null);
  const previous = useRef({ onboardingStep, onboardingComplete });
  const nextDisabled =
    (onboardingStep === 2 && keyStatus !== "success") || (onboardingStep === 3 && level === null);
  const last = STEP_LABELS.length - 1;
  const activeStep = onboardingComplete ? last : onboardingStep;

  useEffect(() => {
    if (
      moveFocus &&
      (previous.current.onboardingStep !== onboardingStep ||
        previous.current.onboardingComplete !== onboardingComplete)
    ) {
      page.current?.querySelector<HTMLElement>("[data-screen-title]")?.focus();
    }
    previous.current = { onboardingStep, onboardingComplete };
  }, [onboardingStep, onboardingComplete, moveFocus]);

  function next() {
    if (nextDisabled) return;
    if (onboardingStep === last) onChange({ onboardingComplete: true });
    else onChange({ onboardingStep: onboardingStep + 1 });
  }

  return (
    <div className="onboarding" ref={page}>
      <ProgressIndicator step={activeStep} complete={onboardingComplete} />
      {activeStep === 0 && <Welcome />}
      {activeStep === 1 && <MeetTheIcon />}
      {activeStep === 2 && (
        <GeminiKey
          value={state.apiKey}
          status={keyStatus}
          onValueChange={(apiKey) => onChange({ apiKey, keyStatus: "untested" })}
          onTest={(keyStatus) => onChange({ keyStatus })}
        />
      )}
      {activeStep === 3 && <SelfRating level={level} onChange={(level) => onChange({ level })} />}
      {activeStep === 4 && (
        <Preferences settings={state.settings} onChange={(settings) => onChange({ settings })} />
      )}
      {activeStep === last && <AllSet complete={onboardingComplete} />}
      {!onboardingComplete && (
        <div className="onboarding-actions">
          {onboardingStep > 0 && (
            <Button
              variant="ghost"
              icon="back"
              onClick={() => onChange({ onboardingStep: onboardingStep - 1 })}
            >
              Back
            </Button>
          )}
          <Button
            className="onboarding-next"
            icon={onboardingStep === last ? undefined : "forward"}
            disabled={nextDisabled}
            onClick={next}
          >
            {onboardingStep === 0 ? "Get started" : onboardingStep === last ? "Finish" : "Next"}
          </Button>
        </div>
      )}
    </div>
  );
}
