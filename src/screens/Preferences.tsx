import { MODES, THEMES, type CoachState, type PatchState } from "../storage";
import { Choices, ScreenHeading, Toggle } from "../ui";

export default function Preferences({
  state,
  onChange,
}: {
  state: CoachState;
  onChange: PatchState;
}) {
  return (
    <section className="screen">
      <ScreenHeading title="Make it yours">
        Choose how Prompt Coach looks and when it helps. You can change these anytime in settings.
      </ScreenHeading>
      <div className="preference-groups">
        <div className="preference-group">
          <Toggle
            label="Auto suggest"
            description="Show hints automatically when you pause typing."
            checked={state.autoSuggest}
            onChange={(autoSuggest) => onChange({ autoSuggest })}
          />
        </div>
        <div className="preference-group">
          <Choices
            label="Theme"
            description="Choose a look for Prompt Coach, or match your device."
            options={THEMES}
            value={state.theme}
            onChange={(theme) => onChange({ theme })}
          />
        </div>
        <div className="preference-group">
          <Choices
            label="Coaching mode"
            description="Get a rewrite or learn what to improve one hint at a time."
            options={MODES}
            value={state.mode}
            onChange={(mode) => onChange({ mode })}
          />
        </div>
      </div>
    </section>
  );
}
