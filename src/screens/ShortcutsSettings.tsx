import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import {
  BROWSER_COMMAND_ITEMS,
  ON_PAGE_SHORTCUT_ITEMS,
  comboFromKeyboardEvent,
  formatShortcutCaps,
  validateOnPageShortcut,
} from "../lib/shortcuts";
import { defaultShortcuts, type OnPageShortcutKey, type Shortcuts } from "../lib/storage";
import { Button, KeyCaps, Notice, ScreenHeading } from "../ui";

type BrowserCommandBinding = {
  name: string;
  label: string;
  description: string;
  shortcut: string;
};

type RowError = {
  key: OnPageShortcutKey;
  message: string;
};

const SHORTCUTS_SETTINGS_URL = "chrome://extensions/shortcuts";

function openChromeShortcutsPage() {
  chrome?.tabs?.create?.({ url: SHORTCUTS_SETTINGS_URL });
}

function shortcutsMatchDefault(shortcuts: Shortcuts): boolean {
  return ON_PAGE_SHORTCUT_ITEMS.every(({ key }) => shortcuts[key] === defaultShortcuts[key]);
}

export default function ShortcutsSettings({
  shortcuts,
  onChange,
}: {
  shortcuts: Shortcuts;
  onChange: (shortcuts: Shortcuts) => void;
}) {
  const [browserCommands, setBrowserCommands] = useState<BrowserCommandBinding[]>(() =>
    BROWSER_COMMAND_ITEMS.map((item) => ({ ...item, shortcut: "" })),
  );
  const [recordingKey, setRecordingKey] = useState<OnPageShortcutKey | null>(null);
  const [rowError, setRowError] = useState<RowError | null>(null);

  const loadBrowserCommands = useCallback(() => {
    const getAll = typeof chrome !== "undefined" ? chrome.commands?.getAll : undefined;
    if (!getAll) return;

    try {
      getAll((commands) => {
        const byName = new Map(commands.map((command) => [command.name ?? "", command]));
        setBrowserCommands(
          BROWSER_COMMAND_ITEMS.map((item) => {
            const matched = byName.get(item.name);
            return {
              ...item,
              shortcut: typeof matched?.shortcut === "string" ? matched.shortcut.trim() : "",
            };
          }),
        );
      });
    } catch {
      // Ignore if extension commands API is unavailable outside Chrome.
    }
  }, []);

  useEffect(() => {
    loadBrowserCommands();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState !== "hidden") {
        loadBrowserCommands();
      }
    };

    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    return () => {
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [loadBrowserCommands]);

  function startRecording(key: OnPageShortcutKey) {
    setRowError(null);
    setRecordingKey(key);
  }

  function stopRecording() {
    setRecordingKey(null);
  }

  function resetOne(key: OnPageShortcutKey) {
    setRowError(null);
    setRecordingKey(null);
    onChange({
      ...shortcuts,
      [key]: defaultShortcuts[key],
    });
  }

  function resetAll() {
    setRowError(null);
    setRecordingKey(null);
    onChange({ ...defaultShortcuts });
  }

  function handleRecorderKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    targetKey: OnPageShortcutKey,
  ) {
    if (event.nativeEvent.isComposing) return;

    if (event.key === "Tab" && !event.ctrlKey && !event.altKey && !event.metaKey) {
      setRecordingKey(null);
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const combo = comboFromKeyboardEvent(event.nativeEvent);
    if (!combo) return;

    const validation = validateOnPageShortcut(combo, targetKey, shortcuts, browserCommands);
    if (!validation.ok) {
      setRowError({ key: targetKey, message: validation.error });
      return;
    }

    setRowError(null);
    setRecordingKey(null);
    onChange({
      ...shortcuts,
      [targetKey]: validation.combo,
    });
  }

  const allDefault = shortcutsMatchDefault(shortcuts);

  return (
    <section className="screen">
      <ScreenHeading title="Keyboard shortcuts">
        View global browser shortcuts and customize the keys that work inside Prompt Coach cards.
      </ScreenHeading>

      <div className="shortcut-sections">
        <div className="shortcut-section">
          <div className="shortcut-section-header">
            <div>
              <h2 className="choice-legend">Browser-wide shortcuts</h2>
              <p className="field-help">
                Managed by Chrome. If one shows Not set, Chrome or another extension claimed that
                combo.
              </p>
            </div>
            <Button variant="tertiary" size="compact" onClick={openChromeShortcutsPage}>
              Open Chrome shortcut settings
            </Button>
          </div>

          <div className="preference-groups">
            {browserCommands.map((item) => {
              const caps = formatShortcutCaps(item.shortcut);
              return (
                <div className="preference-group shortcut-row" key={item.name}>
                  <div className="shortcut-row-main">
                    <div className="shortcut-row-copy">
                      <span className="choice-legend">{item.label}</span>
                      <p className="choice-description">{item.description}</p>
                    </div>
                    <div className="shortcut-row-actions">
                      {caps.length > 0 ? (
                        <KeyCaps keys={caps} />
                      ) : (
                        <span className="tag">Not set</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="shortcut-section">
          <div className="shortcut-section-header">
            <div>
              <h2 className="choice-legend">On-page card shortcuts</h2>
              <p className="field-help">Work only while the Prompt Coach card is open on a page.</p>
            </div>
            <Button variant="ghost" size="compact" onClick={resetAll} disabled={allDefault}>
              Reset all
            </Button>
          </div>

          <div className="preference-groups">
            {ON_PAGE_SHORTCUT_ITEMS.map((item) => {
              const isRecording = recordingKey === item.key;
              const currentCombo = shortcuts[item.key];
              const isDefault = currentCombo === defaultShortcuts[item.key];
              const errorMessage = rowError?.key === item.key ? rowError.message : null;
              const caps = formatShortcutCaps(currentCombo);

              return (
                <div className="preference-group shortcut-row" key={item.key}>
                  <div className="shortcut-row-main">
                    <div className="shortcut-row-copy">
                      <span className="choice-legend">{item.label}</span>
                      <p className="choice-description">{item.description}</p>
                    </div>
                    <div className="shortcut-row-actions" data-shortcut={currentCombo}>
                      {isRecording ? (
                        <>
                          <button
                            autoFocus
                            type="button"
                            className="shortcut-recorder"
                            aria-label={`Press new shortcut for ${item.label}`}
                            onKeyDown={(event) => handleRecorderKeyDown(event, item.key)}
                            onBlur={stopRecording}
                          >
                            Press keys…
                          </button>
                          <Button
                            variant="ghost"
                            size="compact"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={stopRecording}
                          >
                            Cancel
                          </Button>
                        </>
                      ) : (
                        <>
                          {caps.length > 0 ? (
                            <KeyCaps keys={caps} />
                          ) : (
                            <span className="tag">Not set</span>
                          )}
                          <Button
                            variant="tertiary"
                            size="compact"
                            aria-label={`Change shortcut for ${item.label}`}
                            onClick={() => startRecording(item.key)}
                          >
                            Change
                          </Button>
                        </>
                      )}
                      <Button
                        variant="ghost"
                        size="compact"
                        aria-label={`Reset shortcut for ${item.label} to default`}
                        disabled={isDefault}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => resetOne(item.key)}
                      >
                        Reset to default
                      </Button>
                    </div>
                  </div>
                  {errorMessage && (
                    <Notice variant="error" title="Shortcut unavailable.">
                      {errorMessage}
                    </Notice>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
