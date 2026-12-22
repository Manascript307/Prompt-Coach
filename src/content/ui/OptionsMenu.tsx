import { Toggle } from "./Toggle";

export type OptionsMenuProps = {
  suggestOnClick: boolean;
  autoSuggest: boolean;
  autoSuggestDescription?: string;
  onToggleSuggestOnClick: (next: boolean) => void;
  onToggleAutoSuggest: (next: boolean) => void;
  onOpenSettings?: () => void;
};

export function OptionsMenu({
  suggestOnClick,
  autoSuggest,
  autoSuggestDescription = "Get suggestions when you pause typing",
  onToggleSuggestOnClick,
  onToggleAutoSuggest,
  onOpenSettings,
}: OptionsMenuProps) {
  return (
    <div className="coach-options-menu" role="dialog" aria-label="Prompt Coach options">
      <div className="coach-menu-header">
        <div className="coach-menu-heading">Prompt Coach</div>
        {onOpenSettings && (
          <button className="coach-menu-link" onClick={onOpenSettings} type="button">
            Settings
          </button>
        )}
      </div>
      <div className="coach-option-row">
        <div>
          <strong>Suggest on click</strong>
          <span>Get suggestions when you tap Prompt Coach</span>
        </div>
        <Toggle
          checked={suggestOnClick}
          label="Suggest on click"
          onChange={onToggleSuggestOnClick}
        />
      </div>
      <div className="coach-option-row">
        <div>
          <strong>Auto suggest</strong>
          <span>{autoSuggestDescription}</span>
        </div>
        <Toggle checked={autoSuggest} label="Auto suggest" onChange={onToggleAutoSuggest} />
      </div>
      <i className="coach-menu-arrow" aria-hidden="true" />
    </div>
  );
}
