export type CoachTooltipProps = {
  text?: string;
};

export function CoachTooltip({ text = "Click Prompt Coach to check" }: CoachTooltipProps) {
  return (
    <div className="coach-hint" role="status">
      {text}
    </div>
  );
}
