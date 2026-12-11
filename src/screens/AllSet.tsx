import { Icon, KeyCaps, ScreenHeading } from "../ui";

export default function AllSet({ complete }: { complete: boolean }) {
  return (
    <section className="screen screen--all-set">
      <span className="completion-icon">
        <Icon name="check" />
      </span>
      <ScreenHeading title="You're ready">
        {complete
          ? "Setup is complete. Your choices are saved in this browser."
          : "You’re all set to start coaching. Here’s how to try your first prompt."}
      </ScreenHeading>
      <ol className="numbered-list">
        <li>
          <span className="step-number">1</span>
          <span>Open an AI chat site.</span>
        </li>
        <li>
          <span className="step-number">2</span>
          <span>Start typing your prompt.</span>
        </li>
        <li>
          <span className="step-number">3</span>
          <div className="shortcut-instruction">
            <span>Click the Prompt Coach icon or press</span>{" "}
            <KeyCaps keys={["Alt", "Shift", "P"]} />
          </div>
        </li>
      </ol>
    </section>
  );
}
