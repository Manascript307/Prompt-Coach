import type { ReactNode } from "react";

export type CoachIconName = "sparkles" | "plus" | "minus" | "close" | "alert" | "bulb" | "check";

const iconPaths: Record<CoachIconName, ReactNode> = {
  sparkles: (
    <>
      <path d="m12 2 .7 2.3L15 5l-2.3.7L12 8l-.7-2.3L9 5l2.3-.7L12 2Z" />
      <path d="m5 6 1.2 3.8L10 11l-3.8 1.2L5 16l-1.2-3.8L0 11l3.8-1.2L5 6Z" />
    </>
  ),
  plus: <path d="M8 2v12M2 8h12" />,
  minus: <path d="M2 8h12" />,
  close: <path d="m3 3 10 10M13 3 3 13" />,
  alert: (
    <>
      <path d="M8 1.5 15 14H1L8 1.5Z" />
      <path d="M8 6v3.5M8 12h.01" />
    </>
  ),
  bulb: (
    <>
      <path d="M4.5 10.5a5 5 0 1 1 7 0c-.8.7-1.1 1.2-1.1 2H5.6c0-.8-.3-1.3-1.1-2Z" />
      <path d="M6 15h4M6.2 12.5h3.6" />
    </>
  ),
  check: <path d="m2 8 4 4 8-8" />,
};

export function Icon({ name, size = 16 }: { name: CoachIconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      className="coach-icon"
      fill="none"
      height={size}
      viewBox="0 0 16 16"
      width={size}
    >
      {iconPaths[name]}
    </svg>
  );
}
