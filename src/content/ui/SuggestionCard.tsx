import { Icon, type CoachIconName } from "./icons";

export type SuggestionVariant = "vague" | "missing" | "expanded" | "good";

export type SuggestionHintItem = {
  label: string;
  hint: string;
  why: string;
  insert?: string;
};

export type SuggestionCardProps = {
  variant: SuggestionVariant;
  title: string;
  summary?: string;
  hints?: readonly SuggestionHintItem[];
  ideasHeading?: string;
  activeHintLabel?: string | null;
  onSelectHint?: (label: string | null) => void;
  onInsertHint?: (text: string) => void;
  onClose: () => void;
};

const variantIcons: Record<SuggestionVariant, CoachIconName> = {
  vague: "alert",
  missing: "bulb",
  expanded: "bulb",
  good: "check",
};

export function SuggestionCard({
  variant,
  title,
  summary,
  hints = [],
  ideasHeading = "Context ideas you could add",
  activeHintLabel = null,
  onSelectHint,
  onInsertHint,
  onClose,
}: SuggestionCardProps) {
  const iconName = variantIcons[variant];
  const activeHint =
    activeHintLabel !== null
      ? (hints.find((item) => item.label === activeHintLabel) ?? null)
      : null;

  return (
    <div className={`coach-suggestion-card coach-suggestion-${variant}`} role="status">
      <button
        aria-label="Close suggestion"
        className="coach-close-button"
        onClick={onClose}
        type="button"
      >
        <Icon name="close" size={12} />
      </button>
      <div className="coach-suggestion-top">
        <span className="coach-status-icon">
          <Icon name={iconName} size={15} />
        </span>
        <div>
          <strong>{title}</strong>
          {summary && <p>{summary}</p>}
        </div>
      </div>
      {variant !== "good" && hints.length > 0 && (
        <div className="coach-context-ideas">
          <span>{ideasHeading}</span>
          <ul>
            {hints.map((item) => {
              const isOpen = activeHint?.label === item.label;
              return (
                <li key={item.label}>
                  <button
                    aria-expanded={isOpen}
                    className={`coach-idea-chip${isOpen ? " is-open" : ""}`}
                    onClick={() => onSelectHint?.(isOpen ? null : item.label)}
                    type="button"
                  >
                    <Icon name={isOpen ? "minus" : "plus"} size={10} />
                    <span>{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {activeHint && (
            <div className="coach-reference-panel">
              <strong>{activeHint.label}</strong>
              <p className="coach-reference-hint">{activeHint.hint}</p>
              <p className="coach-reference-why">{activeHint.why}</p>
              {activeHint.insert && (
                <div className="coach-reference-insert">
                  <span className="coach-reference-snippet">{activeHint.insert}</span>
                  {onInsertHint && (
                    <button
                      className="coach-action coach-action-secondary"
                      onClick={() => onInsertHint(activeHint.insert!)}
                      type="button"
                    >
                      Insert
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      <div className="coach-suggestion-actions">
        <button className="coach-action coach-action-secondary" onClick={onClose} type="button">
          Dismiss
        </button>
      </div>
      <i className="coach-card-arrow" aria-hidden="true" />
    </div>
  );
}
