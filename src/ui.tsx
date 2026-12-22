import {
  Fragment,
  useId,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { STEP_LABELS } from "./lib/storage";

const assetPathPrefix = `${import.meta.env.BASE_URL}assets`;
const iconPathPrefix = `${import.meta.env.BASE_URL}icons`;

const icons = {
  lock: "locked.svg",
  eye: "43a85160b95b98ab.svg",
  eyeOff: "view-off.svg",
  arrow: "2bb9fd6148667c2c.svg",
  arrowOnColor: "aada8e3fd0967a36.svg",
  stepDone: "11b9ee1eec8100d9.svg",
  stepCurrent: "3d13fede35ecd1c1.svg",
  stepNext: "87f05985c1fb744f.svg",
  success: "37e37dfbede5c8ab.svg",
  error: "83c459a519e51563.svg",
  loadingTrack: "d3790bef5ac03459.svg",
  loadingArc: "0792e5d0e4b87e28.svg",
  tileEmpty: "1a57cb6d7a350235.svg",
  tileSelected: "117157df23778ed9.svg",
  check: "74775474b66a84d3.svg",
  dailyLimit: "43a6cf46a4f1d337.svg",
};

type IconName = keyof typeof icons;

export function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return (
    <img alt="" className={`asset-icon ${className}`} src={`${assetPathPrefix}/${icons[name]}`} />
  );
}

export function Mark({ small = false }: { small?: boolean }) {
  return (
    <span className={`mark${small ? " mark--small" : ""}`} aria-hidden="true">
      <img alt="" className="mark-image" src={`${iconPathPrefix}/icon-128.png`} />
    </span>
  );
}

export function Brand({ small = false }: { small?: boolean }) {
  return (
    <div className="brand">
      <Mark small={small} />
      <span>Prompt Coach</span>
    </div>
  );
}

export function ScreenHeading({
  title,
  children,
  display = false,
}: {
  title: string;
  children?: ReactNode;
  display?: boolean;
}) {
  return (
    <header className="screen-heading">
      <h1
        className={display ? "page-title page-title--display" : "page-title"}
        data-screen-title
        tabIndex={-1}
      >
        {title}
      </h1>
      {children && <p className="screen-description">{children}</p>}
    </header>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "regular",
  icon,
  className = "",
  ...props
}: (
  | (ComponentPropsWithoutRef<"button"> & { href?: never })
  | (ComponentPropsWithoutRef<"a"> & { href: string })
) & {
  variant?: "primary" | "tertiary" | "ghost";
  size?: "regular" | "compact" | "field";
  icon?: "forward" | "back";
}) {
  const classes = `button button--${variant} button--${size} ${className}`;
  const content = (
    <>
      {icon === "back" && <Icon name="arrow" className="button-arrow button-arrow--back" />}
      {children}
      {icon === "forward" && (
        <Icon name={variant === "primary" ? "arrowOnColor" : "arrow"} className="button-arrow" />
      )}
    </>
  );

  if (props.href !== undefined) {
    return (
      <a {...props} className={classes}>
        {content}
      </a>
    );
  }

  return (
    <button {...props} type={props.type ?? "button"} className={classes}>
      {content}
    </button>
  );
}

export function TextLink({ children, ...props }: ComponentPropsWithoutRef<"a">) {
  return (
    <a className="text-link" {...props}>
      {children}
      <Icon name="arrow" className="link-arrow" />
    </a>
  );
}

export function ProgressIndicator({
  step,
  complete = false,
}: {
  step: number;
  complete?: boolean;
}) {
  return (
    <nav className="setup-progress" aria-label="Setup progress">
      <p className="progress-caption">
        {complete ? "All 6 steps complete" : `Step ${step + 1} of ${STEP_LABELS.length}`}
      </p>
      <ol className="progress-steps">
        {STEP_LABELS.map((label, index) => {
          const status = complete || index < step ? "done" : index === step ? "current" : "next";
          return (
            <li
              key={label}
              className={`progress-step progress-step--${status}`}
              aria-current={status === "current" ? "step" : undefined}
            >
              <Icon
                name={
                  status === "done" ? "stepDone" : status === "current" ? "stepCurrent" : "stepNext"
                }
              />
              <span>
                {label}
                {status === "done" && <span className="sr-only">, completed</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

type Option<Value extends string> = { value: Value; label: string; description?: string };

export function Choices<Value extends string>({
  label,
  description,
  options,
  value,
  onChange,
  variant = "segmented",
  compact = false,
}: {
  label: string;
  description?: string;
  options: readonly Option<Value>[];
  value: Value | null;
  onChange: (value: Value) => void;
  variant?: "segmented" | "tiles";
  compact?: boolean;
}) {
  const name = useId();
  const descriptionId = `${name}-description`;
  const selectedIndex = options.findIndex((option) => option.value === value);
  const selectionStyle =
    variant === "segmented"
      ? ({
          "--choice-count": options.length,
          "--choice-index": Math.max(0, selectedIndex),
        } as CSSProperties)
      : undefined;

  return (
    <fieldset
      className={`choices${compact ? " choices--compact" : ""}`}
      aria-describedby={description ? descriptionId : undefined}
    >
      <legend className={variant === "tiles" ? "sr-only" : "choice-legend"}>{label}</legend>
      {description && (
        <p className="choice-description" id={descriptionId}>
          {description}
        </p>
      )}
      <div
        className={`choice-options choice-options--${variant}`}
        data-has-selection={selectedIndex >= 0}
        style={selectionStyle}
      >
        {options.map((option) => (
          <label className="choice-option" key={option.value}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span className="choice-copy">
              <span className="choice-label">{option.label}</span>
              {option.description && <span className="choice-helper">{option.description}</span>}
            </span>
            {variant === "tiles" && (
              <Icon
                name={value === option.value ? "tileSelected" : "tileEmpty"}
                className="tile-indicator"
              />
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="toggle-row">
      <div>
        <span className="choice-legend" id={`${id}-label`}>
          {label}
        </span>
        <p className="choice-description" id={`${id}-description`}>
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-description`}
        className="toggle"
        onClick={() => onChange(!checked)}
      >
        <span className="toggle-track" aria-hidden="true" />
        <span className="toggle-label" aria-hidden="true">
          <span className="toggle-label-off">Off</span>
          <span className="toggle-label-on">On</span>
        </span>
      </button>
    </div>
  );
}

export function KeyCaps({ keys }: { keys: readonly string[] }) {
  return (
    <span className="key-caps">
      {keys.map((key, index) => (
        <Fragment key={key}>
          {index > 0 && <span className="key-plus">+</span>}
          <kbd className="key-cap">{key}</kbd>
        </Fragment>
      ))}
    </span>
  );
}

export function Notice({
  variant,
  title,
  children,
  id,
}: {
  variant: "success" | "error";
  title: string;
  children: ReactNode;
  id?: string;
}) {
  return (
    <div className={`notice notice--${variant}`} id={id}>
      <Icon name={variant} />
      <p>
        <strong>{title}</strong> {children}
      </p>
    </div>
  );
}

export function LoadingIndicator({ children }: { children: ReactNode }) {
  return (
    <div className="loading-indicator">
      <span className="loading-icon">
        <Icon name="loadingTrack" />
        <Icon name="loadingArc" className="loading-arc" />
      </span>
      {children}
    </div>
  );
}
