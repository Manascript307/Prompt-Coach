import type { MouseEvent } from "react";
import { Icon } from "./icons";

export type CoachIndicator = "off" | "enabled" | "danger" | "warning" | "success";

export type CoachButtonProps = {
  indicator: CoachIndicator;
  autoSuggest: boolean;
  expanded: boolean;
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
  label = "Prompt Coach",
  compact = false,
  disabled = false,
  onClick,
  onContextMenu,
}: CoachButtonProps) {
  return (
    <button
      aria-expanded={expanded}
      aria-label={label}
      className={`coach-button indicator-${indicator}${compact ? " is-compact" : ""}`}
      disabled={disabled}
      onClick={onClick}
      onContextMenu={onContextMenu}
      type="button"
    >
      <Icon name="sparkles" />
      {!compact && <span>{label}</span>}
      {autoSuggest && <i className="auto-indicator" aria-hidden="true" />}
    </button>
  );
}
