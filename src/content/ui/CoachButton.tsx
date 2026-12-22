import type { MouseEvent } from "react";
import { Icon } from "./icons";

export type CoachIndicator = "off" | "enabled" | "thinking" | "danger" | "warning" | "success";

export type CoachButtonProps = {
  indicator: CoachIndicator;
  autoSuggest: boolean;
  expanded: boolean;
  count?: number;
  title?: string;
  label?: string;
  compact?: boolean;
  disabled?: boolean;
  onClick: () => void;
  onContextMenu?: (event: MouseEvent<HTMLButtonElement>) => void;
};

export function CoachButton({
  indicator,
  autoSuggest,
  expanded,
  count,
  title = "Prompt Coach",
  label = "Prompt Coach",
  compact = false,
  disabled = false,
  onClick,
  onContextMenu,
}: CoachButtonProps) {
  return (
    <button
      aria-expanded={expanded}
      aria-label={title}
      className={`coach-button indicator-${indicator}${compact ? " is-compact" : ""}`}
      disabled={disabled}
      onClick={onClick}
      onContextMenu={onContextMenu}
      title={title}
      type="button"
    >
      <Icon name="sparkles" />
      {!compact && <span>{label}</span>}
      {typeof count === "number" && count > 0 && (
        <span className="coach-count-badge" aria-label={`${count} hints available`}>
          {count}
        </span>
      )}
      {autoSuggest && indicator !== "off" && <i className="auto-indicator" aria-hidden="true" />}
    </button>
  );
}
