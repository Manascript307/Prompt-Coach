import { LEVELS, type Level } from "../lib/storage";
import { Choices, ScreenHeading } from "../ui";

export default function SelfRating({
  level,
  onChange,
}: {
  level: Level | null;
  onChange: (value: Level) => void;
}) {
  return (
    <section className="screen">
      <ScreenHeading title="How comfortable are you with writing prompts?">
        Pick the option that sounds most like you. It helps Prompt Coach start with the right amount
        of guidance.
      </ScreenHeading>
      <Choices
        label="Your comfort with writing prompts"
        options={LEVELS}
        value={level}
        onChange={onChange}
        variant="tiles"
      />
    </section>
  );
}
