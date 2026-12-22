import { useState } from "react";
import type { AnalyzePromptResult } from "../background/gemini";
import type { CoachState, PatchState } from "../lib/storage";
import { requestPromptAnalysis } from "../services/analyze";
import { Button, LoadingIndicator } from "../ui";
import GeminiKey from "./GeminiKey";
import Preferences from "./Preferences";
import SelfRating from "./SelfRating";
import ShortcutsSettings from "./ShortcutsSettings";
import SiteSettings from "./SiteSettings";

export const SETTINGS_SECTIONS = [
  { id: "api-key", label: "Gemini key" },
  { id: "skill-level", label: "Skill level" },
  { id: "preferences", label: "Preferences" },
  { id: "sites", label: "Sites" },
  { id: "shortcuts", label: "Shortcuts" },
] as const;

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]["id"];

const SAMPLE_DRAFT = "Create a poster for my college event";

export default function Settings({
  section,
  state,
  onChange,
}: {
  section: SettingsSection;
  state: CoachState;
  onChange: PatchState;
}) {
  // Temporary prompt-analysis test state; safe to remove later.
  const [testingSample, setTestingSample] = useState(false);
  const [sampleResult, setSampleResult] = useState<AnalyzePromptResult | null>(null);

  async function runSampleTest() {
    if (testingSample) return;
    setTestingSample(true);
    const result = await requestPromptAnalysis({
      draft: SAMPLE_DRAFT,
      level: state.level,
      mode: state.settings.mode,
      site: "settings-test",
    });
    setSampleResult(result);
    setTestingSample(false);
  }

  return (
    <div className="settings">
      <nav className="settings-nav" aria-label="Settings sections">
        {SETTINGS_SECTIONS.map((item) => (
          <a
            key={item.id}
            href={`#/settings/${item.id}`}
            className={`settings-tab${section === item.id ? " settings-tab--current" : ""}`}
            aria-current={section === item.id ? "page" : undefined}
          >
            {item.label}
          </a>
        ))}
      </nav>
      {section === "api-key" && (
        <GeminiKey
          value={state.apiKey}
          status={state.keyStatus}
          onValueChange={(apiKey) => onChange({ apiKey, keyStatus: "untested" })}
          onTest={(keyStatus) => onChange({ keyStatus })}
        />
      )}
      {section === "skill-level" && (
        <SelfRating level={state.level} onChange={(level) => onChange({ level })} />
      )}
      {section === "preferences" && (
        <Preferences settings={state.settings} onChange={(settings) => onChange({ settings })} />
      )}
      {section === "sites" && (
        <SiteSettings settings={state.settings} onChange={(settings) => onChange({ settings })} />
      )}
      {section === "shortcuts" && (
        <ShortcutsSettings
          shortcuts={state.shortcuts}
          onChange={(shortcuts) => onChange({ shortcuts })}
        />
      )}

      {/* Temporary test block for analyzePrompt; safe to remove later. */}
      <aside className="settings-test" aria-label="Temporary Gemini analysis test">
        <div className="settings-test-header">
          <div>
            <p className="choice-legend">Temporary Gemini test</p>
            <p className="field-help">Sample draft: “{SAMPLE_DRAFT}”</p>
          </div>
          <Button
            variant="tertiary"
            size="compact"
            onClick={runSampleTest}
            disabled={testingSample}
          >
            Test analyzePrompt
          </Button>
        </div>
        {testingSample && <LoadingIndicator>Running analyzePrompt...</LoadingIndicator>}
        {sampleResult && (
          <pre className="settings-test-output">{JSON.stringify(sampleResult, null, 2)}</pre>
        )}
      </aside>
    </div>
  );
}
