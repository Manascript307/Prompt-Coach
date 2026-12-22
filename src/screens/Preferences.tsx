import { MODES, THEMES, type CoachSettings } from "../lib/storage";
import { Choices, ScreenHeading, Toggle } from "../ui";

export default function Preferences({
  settings,
  onChange,
}: {
  settings: CoachSettings;
  onChange: (settings: CoachSettings) => void;
}) {
  function update(patch: Partial<CoachSettings>) {
    onChange({ ...settings, ...patch });
  }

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
            checked={settings.autoSuggest}
            onChange={(autoSuggest) => update({ autoSuggest })}
          />
        </div>
        <div className="preference-group">
          <Choices
            label="Theme"
            description="Choose a look for Prompt Coach, or match your device."
            options={THEMES}
            value={settings.theme}
            onChange={(theme) => update({ theme })}
          />
        </div>
        <div className="preference-group">
          <Choices
            label="Coaching mode"
            description="Get a rewrite or learn what to improve one hint at a time."
            options={MODES}
            value={settings.mode}
            onChange={(mode) => update({ mode })}
          />
        </div>
      </div>
    </section>
  );
}
