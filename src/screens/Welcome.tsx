import { Icon, Mark, ScreenHeading } from "../ui";

export default function Welcome() {
  return (
    <section className="screen screen--welcome">
      <div className="welcome-lockup">
        <Mark />
        <span className="tag">Open source browser extension</span>
      </div>
      <ScreenHeading title="Write better prompts, one hint at a time." display>
        Get gentle hints as you write in your favorite AI chats.
        <br />
        Learn what makes a clearer prompt, right where you type.
      </ScreenHeading>
      <aside className="privacy-note" aria-label="Privacy note">
        <Icon name="lock" className="neutral-icon" />
        <p>
          Your prompts go to Google Gemini with your own key. Your progress stays in this browser.
        </p>
      </aside>
    </section>
  );
}
