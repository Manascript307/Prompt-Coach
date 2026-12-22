import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { KeyStatus } from "../lib/storage";
import { getKeyTestCopy, testGeminiKey } from "../services/keyTest";
import { Button, Icon, LoadingIndicator, Notice, ScreenHeading, TextLink } from "../ui";

const instructions = ["Open Google AI Studio", "Create a free key", "Paste it here"];

export default function GeminiKey({
  value,
  status,
  onValueChange,
  onTest,
}: {
  value: string;
  status: KeyStatus;
  onValueChange: (value: string) => void;
  onTest: (status: KeyStatus) => void;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const [testing, setTesting] = useState(false);
  const [errorDetail, setErrorDetail] = useState<ReactNode | null>(null);
  const requestId = useRef(0);
  const shownStatus = testing ? "testing" : status;
  const { untestedHelp, defaultErrorDetail } = getKeyTestCopy();

  useEffect(
    () => () => {
      requestId.current += 1;
    },
    [],
  );

  async function testKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!value.trim() || testing) return;

    const currentRequest = ++requestId.current;
    setErrorDetail(null);
    onTest("untested");
    setTesting(true);

    try {
      const result = await testGeminiKey(value);
      if (requestId.current !== currentRequest) return;
      setErrorDetail(result.errorDetail ?? null);
      onTest(result.status);
    } catch {
      if (requestId.current !== currentRequest) return;
      setErrorDetail(null);
      onTest("error");
    } finally {
      if (requestId.current === currentRequest) {
        setTesting(false);
      }
    }
  }

  return (
    <section className="screen">
      <ScreenHeading title="Connect Gemini">
        Prompt Coach uses your own Gemini API key. Your key is stored only in this browser.
      </ScreenHeading>
      <div className="key-guide">
        <ol className="numbered-list numbered-list--compact">
          {instructions.map((instruction, index) => (
            <li key={instruction}>
              <span className="step-number">{index + 1}</span>
              <span>{instruction}</span>
            </li>
          ))}
        </ol>
        <TextLink href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
          Get a free key<span className="sr-only"> (opens in a new tab)</span>
        </TextLink>
      </div>
      <form className="key-form" onSubmit={testKey} autoComplete="off">
        <label className="field-label" htmlFor={id}>
          Gemini API key
        </label>
        <div className="key-form-fields">
          <div
            className={`password-field${shownStatus === "error" ? " password-field--invalid" : ""}`}
          >
            <input
              id={id}
              type={visible ? "text" : "password"}
              value={value}
              placeholder="Paste your API key"
              disabled={testing}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={shownStatus === "error"}
              aria-describedby={shownStatus === "untested" ? `${id}-help` : `${id}-status`}
              onChange={(event) => {
                setErrorDetail(null);
                onValueChange(event.target.value);
              }}
            />
            <Button
              variant="ghost"
              size="field"
              className="password-visibility"
              onClick={() => setVisible(!visible)}
              aria-label={visible ? "Hide key" : "Show key"}
              disabled={testing}
            >
              <Icon name={visible ? "eyeOff" : "eye"} className="neutral-icon" />
            </Button>
          </div>
          <Button type="submit" variant="tertiary" size="field" disabled={!value.trim() || testing}>
            Test key
          </Button>
        </div>
        <div className="key-status" id={`${id}-status`} role="status" aria-live="polite">
          {shownStatus === "testing" && (
            <LoadingIndicator>Checking your API key...</LoadingIndicator>
          )}
          {shownStatus === "success" && (
            <Notice variant="success" title="Key accepted.">
              You can continue setup.
            </Notice>
          )}
          {shownStatus === "error" && (
            <Notice variant="error" title="Couldn’t connect.">
              {errorDetail ?? defaultErrorDetail}
            </Notice>
          )}
          {shownStatus === "untested" && (
            <p className="field-help" id={`${id}-help`}>
              {untestedHelp}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
