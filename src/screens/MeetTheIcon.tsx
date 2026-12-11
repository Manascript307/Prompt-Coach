import { Icon, ScreenHeading } from "../ui";

const states = [
  { name: "Idle", detail: "Ready when you start typing.", icon: "idle" },
  { name: "Thinking", detail: "Checking your draft for a useful hint.", icon: "thinking" },
  {
    name: "Suggestions available",
    detail: "Open the card to see what you could improve.",
    icon: "suggestions",
    count: 2,
  },
  { name: "Prompt looks good", detail: "There’s nothing to change right now.", icon: "good" },
  {
    name: "Limit reached or error",
    detail: "Open the icon to see what happened.",
    icon: "warning",
  },
  { name: "Off", detail: "Coaching is paused on this site.", icon: "off" },
] as const;

type StateIcon = (typeof states)[number]["icon"];

function PlaceholderIcon({ kind }: { kind: StateIcon }) {
  return (
    <svg
      className={`coach-state-icon coach-state-icon--${kind}`}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      aria-hidden="true"
    >
      {kind === "idle" && (
        <>
          <circle cx="8" cy="8" r="5.75" />
          <circle cx="8" cy="8" r="1" fill="currentColor" />
        </>
      )}
      {kind === "thinking" && <circle cx="8" cy="8" r="5.75" strokeDasharray="1.5 2" />}
      {kind === "suggestions" && (
        <>
          <path d="M2.75 3.75h10.5v7.5H8l-3 2v-2H2.75z" />
          <path d="M5 6.25h6M5 8.75h4.5" />
        </>
      )}
      {kind === "good" && (
        <>
          <circle cx="8" cy="8" r="5.75" />
          <path d="m5.1 8.1 1.8 1.8 4-4.2" />
        </>
      )}
      {kind === "warning" && (
        <>
          <path d="M8 2.2 14.2 13H1.8zM8 6v3.5" />
          <path d="M7.4 11H8.6" />
        </>
      )}
      {kind === "off" && (
        <>
          <circle cx="8" cy="8" r="5.75" />
          <path d="M4.2 11.8 11.8 4.2" />
        </>
      )}
    </svg>
  );
}

export default function MeetTheIcon() {
  return (
    <section className="screen screen--icon">
      <ScreenHeading title="Meet the icon">
        Look beside the send button in your AI chat. The icon changes to let you know when there’s
        something useful to see.
      </ScreenHeading>
      <figure className="composer-example">
        <figcaption className="micro-label">Example chat input</figcaption>
        <div className="composer-field">
          <span>Help me plan a weekend trip…</span>
          <div className="composer-actions" aria-label="Prompt Coach beside the send button">
            <span className="composer-coach">
              <PlaceholderIcon kind="idle" />
            </span>
            <span className="composer-send">
              <Icon name="arrowOnColor" />
            </span>
          </div>
        </div>
      </figure>
      <div className="icon-reference">
        <div className="icon-reference-heading">
          <h2>Icon states</h2>
          <span className="micro-label">Placeholder icons</span>
        </div>
        <ul>
          {states.map((state) => (
            <li className="icon-state-row" key={state.icon}>
              <span className="state-glyph">
                <PlaceholderIcon kind={state.icon} />
              </span>
              <div>
                <p className="state-name">{state.name}</p>
                <p className="state-detail">{state.detail}</p>
              </div>
              {"count" in state && <span className="tag">{state.count} hints</span>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
