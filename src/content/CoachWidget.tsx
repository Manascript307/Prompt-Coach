import {
  CoachButton,
  CoachTooltip,
  OptionsMenu,
  SuggestionCard,
  type CoachIndicator,
  type SuggestionHintItem,
  type SuggestionVariant,
} from "./ui";

export type CoachPhase = "idle" | "thinking" | "hints" | "good" | "error";
export type OpenPanel = "menu" | "card" | null;

export type CoachWidgetState = {
  phase: CoachPhase;
  enabled: boolean;
  compact: boolean;
  autoSuggest: boolean;
  suggestOnClick: boolean;
  openPanel: OpenPanel;
  hints: readonly SuggestionHintItem[];
  selectedHintLabels: readonly string[];
  activeHintLabel: string | null;
  errorTitle: string;
  errorSummary: string;
  showTooltip: boolean;
  tooltipText?: string;
  popoverAlign: "left" | "right";
};

export type CoachWidgetProps = {
  state: CoachWidgetState;
  onButtonClick: () => void;
  onButtonContextMenu: () => void;
  onToggleSuggestOnClick: (next: boolean) => void;
  onToggleAutoSuggest: (next: boolean) => void;
  onOpenSettings: () => void;
  onToggleHint: (label: string) => void;
  onAddToPrompt: () => void;
  onInsertHint: (text: string) => void;
  onClosePanel: () => void;
};

function getIndicator(state: CoachWidgetState): {
  indicator: CoachIndicator;
  count?: number;
  title: string;
} {
  if (!state.enabled) {
    return { indicator: "off", title: "Prompt Coach — Off on this site" };
  }
  if (state.phase === "thinking") {
    return { indicator: "thinking", title: "Prompt Coach — Checking your draft..." };
  }
  if (state.phase === "hints" && state.hints.length > 0) {
    const noun = state.hints.length === 1 ? "hint" : "hints";
    return {
      indicator: "warning",
      count: state.hints.length,
      title: `Prompt Coach — ${state.hints.length} ${noun} available`,
    };
  }
  if (state.phase === "good") {
    return { indicator: "success", title: "Prompt Coach — Prompt looks good" };
  }
  if (state.phase === "error") {
    return { indicator: "danger", title: `Prompt Coach — ${state.errorTitle}` };
  }
  if (!state.autoSuggest && !state.suggestOnClick) {
    return { indicator: "off", title: "Prompt Coach — Auto suggest is off" };
  }
  return { indicator: "enabled", title: "Prompt Coach — Ready" };
}

function getCardProps(state: CoachWidgetState): {
  variant: SuggestionVariant;
  title: string;
  summary?: string;
  hints: readonly SuggestionHintItem[];
} {
  if (state.phase === "error") {
    return {
      variant: "vague",
      title: state.errorTitle,
      summary: state.errorSummary,
      hints: [],
    };
  }
  if (state.phase === "good") {
    return {
      variant: "good",
      title: "Prompt looks good!",
      summary: "You’re all set to send.",
      hints: [],
    };
  }
  const count = state.hints.length;
  return {
    variant: count > 1 ? "expanded" : "missing",
    title:
      count === 1
        ? "One detail could make this clearer"
        : `${count} details could strengthen your prompt`,
    summary:
      count === 1 ? state.hints[0]?.hint : "Pick any hint chips below to add to your prompt.",
    hints: state.hints,
  };
}

export function CoachWidget({
  state,
  onButtonClick,
  onButtonContextMenu,
  onToggleSuggestOnClick,
  onToggleAutoSuggest,
  onOpenSettings,
  onToggleHint,
  onAddToPrompt,
  onInsertHint,
  onClosePanel,
}: CoachWidgetProps) {
  const { indicator, count, title } = getIndicator(state);
  const alignClass = `coach-popover coach-popover--${state.popoverAlign}`;
  const card = state.openPanel === "card" ? getCardProps(state) : null;

  return (
    <div className="coach-anchor">
      {state.openPanel === null && state.showTooltip && (
        <div className={alignClass}>
          <CoachTooltip text={state.tooltipText} />
        </div>
      )}
      {state.openPanel === "menu" && (
        <div className={alignClass}>
          <OptionsMenu
            autoSuggest={state.autoSuggest}
            onOpenSettings={onOpenSettings}
            onToggleAutoSuggest={onToggleAutoSuggest}
            onToggleSuggestOnClick={onToggleSuggestOnClick}
            suggestOnClick={state.suggestOnClick}
          />
        </div>
      )}
      {card && (
        <div className={alignClass}>
          <SuggestionCard
            activeHintLabel={state.activeHintLabel}
            hints={card.hints}
            onAddToPrompt={onAddToPrompt}
            onClose={onClosePanel}
            onInsertHint={onInsertHint}
            onToggleHint={onToggleHint}
            selectedHintLabels={state.selectedHintLabels}
            summary={card.summary}
            title={card.title}
            variant={card.variant}
          />
        </div>
      )}
      <CoachButton
        autoSuggest={state.autoSuggest}
        compact={state.compact}
        count={count}
        expanded={state.openPanel !== null}
        indicator={indicator}
        onClick={onButtonClick}
        onContextMenu={(event) => {
          event.preventDefault();
          onButtonContextMenu();
        }}
        title={title}
      />
    </div>
  );
}
