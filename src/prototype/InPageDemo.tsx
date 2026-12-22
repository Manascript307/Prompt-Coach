import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  CoachButton,
  CoachTooltip,
  Icon,
  OptionsMenu,
  SuggestionCard,
  contentCss,
  type CoachIndicator,
  type SuggestionHintItem,
  type SuggestionVariant,
} from "../content/ui";
import type { Theme } from "../lib/storage";
import "./inpage-demo.css";

// Renders real src/content/ui components inside an isolated Shadow DOM container.
function ShadowWidget({
  theme,
  className,
  children,
}: {
  theme: Theme;
  className?: string;
  children: ReactNode;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [mountNode, setMountNode] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    let container = shadow.querySelector<HTMLDivElement>(".coach-root");
    if (!container) {
      const style = document.createElement("style");
      style.textContent = contentCss;
      container = document.createElement("div");
      container.className = "coach-root";
      shadow.append(style, container);
    }
    setMountNode(container);
  }, []);

  useEffect(() => {
    if (hostRef.current) {
      hostRef.current.dataset.theme = theme;
    }
  }, [theme]);

  return (
    <div ref={hostRef} className={className} data-theme={theme}>
      {mountNode ? createPortal(children, mountNode) : null}
    </div>
  );
}

// Fake chat icons kept strictly inside src/prototype (not in src/content/ui).
function FakeChatIcon({ kind }: { kind: "mic" | "send" }) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={16}
      stroke="currentColor"
      strokeWidth={1.5}
      viewBox="0 0 16 16"
      width={16}
    >
      {kind === "mic" ? (
        <>
          <rect x="5" y="1.5" width="6" height="9" rx="3" />
          <path d="M2.5 8.5a5.5 5.5 0 0 0 11 0M8 14v2" />
        </>
      ) : (
        <path d="m2 2 12 6-12 6 2-6-2-6Zm2 6h10" />
      )}
    </svg>
  );
}

const SAMPLE_HINTS: Record<
  SuggestionVariant,
  { title: string; summary?: string; hints: SuggestionHintItem[] }
> = {
  vague: {
    title: "Your prompt is too vague",
    summary: "Add more details to get better results.",
    hints: [
      {
        label: "Goal",
        hint: "Goal: ___ (e.g. invite, inform, promote)",
        why: "Clarifies what action the poster should drive.",
      },
      {
        label: "Audience",
        hint: "Audience: ___ (e.g. first-year students)",
        why: "Shapes wording, tone, and visual hierarchy.",
      },
      {
        label: "Format",
        hint: "Format: ___ (e.g. A4 printable poster)",
        why: "Sets the right dimensions and detail level.",
      },
    ],
  },
  missing: {
    title: "One important detail is missing!",
    summary: "Who is the poster for? e.g. students, tech enthusiasts, etc.",
    hints: [
      {
        label: "Audience",
        hint: "Audience: ___ (e.g. students, faculty)",
        why: "Helps tailor tone and headline style.",
      },
      {
        label: "Aspect ratio",
        hint: "Aspect ratio: ___ (e.g. 4:5 or A4)",
        why: "Prevents awkward cropping for print or social.",
      },
      {
        label: "Color style",
        hint: "Colors: ___ (e.g. bold navy and cream)",
        why: "Guides consistent visual design.",
      },
    ],
  },
  expanded: {
    title: "Try adding more context",
    hints: [
      {
        label: "Audience",
        hint: "Audience: ___ (e.g. undergraduate students)",
        why: "Targets the right readers.",
      },
      {
        label: "Aspect ratio",
        hint: "Aspect ratio: ___ (e.g. 4:5, 16:9, A4)",
        why: "Matches where the poster will be displayed.",
      },
      {
        label: "Text to include",
        hint: "Include: event name, date, venue",
        why: "Ensures essential details appear on the poster.",
      },
    ],
  },
  good: {
    title: "Prompt looks good!",
    summary: "You’re all set to send.",
    hints: [],
  },
};

type DemoFrameProps = {
  mode: "start" | "options" | "manual" | "manual-result" | "auto" | "state";
  theme: Theme;
  suggestion?: SuggestionVariant;
  compact?: boolean;
  initialOpenHint?: string | null;
};

function ChatFrame({
  mode,
  theme,
  suggestion = "missing",
  compact = false,
  initialOpenHint = null,
}: DemoFrameProps) {
  const typed = mode !== "start" && mode !== "options";
  const [value, setValue] = useState(typed ? "Create a poster for my college event" : "");
  const [menuOpen, setMenuOpen] = useState(mode === "options");
  const [suggestOnClick, setSuggestOnClick] = useState(
    mode === "manual" || mode === "manual-result",
  );
  const [autoSuggest, setAutoSuggest] = useState(mode === "auto");
  const [visible, setVisible] = useState(
    mode === "manual-result" || mode === "auto" || mode === "state",
  );
  const [checked, setChecked] = useState(
    mode === "manual-result" || mode === "auto" || mode === "state",
  );
  const [activeHint, setActiveHint] = useState<string | null>(initialOpenHint);

  const indicator: CoachIndicator = !checked
    ? autoSuggest || suggestOnClick
      ? "enabled"
      : "off"
    : suggestion === "vague"
      ? "danger"
      : suggestion === "good"
        ? "success"
        : "warning";

  const sample = SAMPLE_HINTS[suggestion];

  const handleCoach = () => {
    if (mode === "start" || mode === "options") {
      setMenuOpen(!menuOpen);
      return;
    }
    setVisible(true);
    setChecked(true);
  };

  return (
    <div className={`inpage-chat-frame${compact ? " is-compact" : ""}`}>
      <div className="inpage-chat-greeting">
        <span className="inpage-greeting-mark">
          <Icon name="sparkles" size={14} />
        </span>
        <strong>How can I help you today?</strong>
      </div>

      <div className="inpage-composer-zone">
        {mode === "manual" && !visible && (
          <ShadowWidget className="inpage-tooltip-slot" theme={theme}>
            <CoachTooltip />
          </ShadowWidget>
        )}
        {mode === "auto" && visible && <div className="inpage-pause-label">after 5 sec pause</div>}
        {menuOpen && (
          <ShadowWidget className="inpage-floating" theme={theme}>
            <OptionsMenu
              autoSuggest={autoSuggest}
              onToggleAutoSuggest={setAutoSuggest}
              onToggleSuggestOnClick={setSuggestOnClick}
              suggestOnClick={suggestOnClick}
            />
          </ShadowWidget>
        )}
        {visible && (
          <ShadowWidget className="inpage-floating" theme={theme}>
            <SuggestionCard
              activeHintLabel={activeHint}
              hints={sample.hints}
              onClose={() => setVisible(false)}
              onSelectHint={setActiveHint}
              summary={sample.summary}
              title={sample.title}
              variant={suggestion}
            />
          </ShadowWidget>
        )}

        <div className="inpage-composer">
          <textarea
            aria-label="Demo chat message"
            onChange={(event) => {
              setValue(event.target.value);
              if (mode === "auto") setVisible(true);
            }}
            placeholder="Ask anything..."
            rows={2}
            value={value}
          />
          <div className="inpage-composer-toolbar">
            <button aria-label="Attach file" className="inpage-icon-button" type="button">
              <Icon name="plus" />
            </button>
            <ShadowWidget theme={theme}>
              <CoachButton
                autoSuggest={autoSuggest}
                compact={mode === "state"}
                expanded={menuOpen || visible}
                indicator={indicator}
                onClick={handleCoach}
              />
            </ShadowWidget>
            <span className="inpage-toolbar-spacer" />
            <button aria-label="Use microphone" className="inpage-icon-button" type="button">
              <FakeChatIcon kind="mic" />
            </button>
            <button aria-label="Send message" className="inpage-send-button" type="button">
              <FakeChatIcon kind="send" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function FrameLabel({ number, title }: { number: string; title: string }) {
  return (
    <div className="inpage-frame-label">
      <span>{number}</span>
      <strong>{title}</strong>
    </div>
  );
}

function StatePill({ children }: { children: ReactNode }) {
  return <div className="inpage-state-pill">{children}</div>;
}

export default function InPageDemo({ theme }: { theme: Theme }) {
  return (
    <div className="inpage-board">
      <header className="inpage-board-header">
        <div className="inpage-eyebrow">PROMPT COACH / IN-PAGE WIDGET DEMO</div>
        <h1 data-screen-title tabIndex={-1}>
          A quieter way to write better prompts.
        </h1>
        <p>Demo storyboard rendered with the real prop-driven Shadow DOM components.</p>
      </header>

      <section className="inpage-grid">
        <article>
          <FrameLabel number="01" title="Starting state" />
          <ChatFrame mode="start" theme={theme} />
        </article>

        <article>
          <FrameLabel number="02" title="Options menu open" />
          <ChatFrame mode="options" theme={theme} />
        </article>

        <article className="inpage-unit-wide">
          <FrameLabel number="03" title="Suggest on click" />
          <div className="inpage-paired-frames">
            <div>
              <ChatFrame compact mode="manual" theme={theme} />
              <StatePill>Suggest on click</StatePill>
            </div>
            <div>
              <ChatFrame compact mode="manual-result" suggestion="missing" theme={theme} />
              <StatePill>After Prompt Coach is clicked</StatePill>
            </div>
          </div>
        </article>

        <article>
          <FrameLabel number="04" title="Automatic suggestion" />
          <ChatFrame initialOpenHint="Audience" mode="auto" suggestion="missing" theme={theme} />
          <StatePill>Auto suggest (5 sec)</StatePill>
        </article>
      </section>

      <section className="inpage-states-section">
        <div className="inpage-states-heading">
          <FrameLabel number="05" title="Suggestion states" />
          <p>Feedback is brief, specific, and always in context.</p>
        </div>
        <div className="inpage-state-grid">
          <div>
            <ChatFrame compact mode="state" suggestion="vague" theme={theme} />
            <StatePill>Prompt is Too Vague (Red Indicator)</StatePill>
          </div>
          <div>
            <ChatFrame
              compact
              initialOpenHint="Aspect ratio"
              mode="state"
              suggestion="expanded"
              theme={theme}
            />
            <StatePill>Expanded Suggestions (Floating Card)</StatePill>
          </div>
          <div>
            <ChatFrame compact mode="state" suggestion="good" theme={theme} />
            <StatePill>Good Prompt (Green Indicator)</StatePill>
          </div>
        </div>

        <div className="inpage-button-legend">
          <div className="inpage-legend-item">
            <ShadowWidget theme={theme}>
              <CoachButton
                autoSuggest={false}
                compact
                expanded={false}
                indicator="off"
                onClick={() => {}}
              />
            </ShadowWidget>
            <span>Off</span>
          </div>
          <div className="inpage-legend-item">
            <ShadowWidget theme={theme}>
              <CoachButton
                autoSuggest={false}
                compact
                expanded={false}
                indicator="enabled"
                onClick={() => {}}
              />
            </ShadowWidget>
            <span>Suggest on click</span>
          </div>
          <div className="inpage-legend-item">
            <ShadowWidget theme={theme}>
              <CoachButton
                autoSuggest
                compact
                expanded={false}
                indicator="enabled"
                onClick={() => {}}
              />
            </ShadowWidget>
            <span>Auto suggest</span>
          </div>
          <div className="inpage-legend-item">
            <span className="inpage-legend-check-group">
              <ShadowWidget theme={theme}>
                <CoachButton
                  autoSuggest={false}
                  compact
                  expanded={false}
                  indicator="danger"
                  onClick={() => {}}
                />
              </ShadowWidget>
              <ShadowWidget theme={theme}>
                <CoachButton
                  autoSuggest={false}
                  compact
                  expanded={false}
                  indicator="warning"
                  onClick={() => {}}
                />
              </ShadowWidget>
              <ShadowWidget theme={theme}>
                <CoachButton
                  autoSuggest={false}
                  compact
                  expanded={false}
                  indicator="success"
                  onClick={() => {}}
                />
              </ShadowWidget>
            </span>
            <span>After check</span>
          </div>
        </div>
      </section>
    </div>
  );
}
