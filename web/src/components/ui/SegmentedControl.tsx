import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../../lib/utils";

export interface SegmentOption<T extends string | number> {
  value: T;
  /** Visible label; also the accessible name when only an icon is shown. */
  label: ReactNode;
  icon?: ReactNode;
}

export interface SegmentedControlProps<T extends string | number> {
  value: T;
  onChange: (value: T) => void;
  options: readonly SegmentOption<T>[];
  /** Accessible name for the group. */
  label: string;
  size?: "sm" | "md";
  /** Stretch every segment so the control fills its container. */
  fullWidth?: boolean;
  /** Icon-only toolbar variant: the label is read by assistive tech but not rendered. */
  iconOnly?: boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * Mutually exclusive choices in one line. Selection is instant and the thumb does not travel:
 * the active segment simply lifts. Arrow keys move between segments.
 */
export function SegmentedControl<T extends string | number>({
  value,
  onChange,
  options,
  label,
  size = "md",
  fullWidth = false,
  iconOnly = false,
  disabled = false,
  className,
}: SegmentedControlProps<T>) {
  const segments = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const count = options.length;
    if (count === 0) return;
    const current = Math.max(0, options.findIndex((option) => option.value === value));
    let next = current;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (current + 1) % count;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (current - 1 + count) % count;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = count - 1;
    else return;
    event.preventDefault();
    onChange(options[next].value);
    segments.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        "inline-flex max-w-full gap-0.5 overflow-x-auto self-start rounded-md bg-fill p-0.5",
        fullWidth && "flex w-full",
        className,
      )}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={String(option.value)}
            ref={(node) => {
              segments.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={iconOnly ? (typeof option.label === "string" ? option.label : undefined) : undefined}
            tabIndex={selected ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-sm px-3 font-medium outline-none transition-[background-color,color,box-shadow] duration-200 ease-out",
              "focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-focus",
              "disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0",
              size === "sm" ? "h-8 text-xs sm:h-7" : "h-9 text-sm sm:h-8",
              fullWidth && "flex-1",
              iconOnly && "w-9 px-0",
              selected ? "bg-segment font-semibold text-label shadow-thumb" : "text-secondary hover:text-label",
            )}
          >
            {option.icon ? (
              <span aria-hidden={iconOnly ? undefined : true} className="contents">
                {option.icon}
              </span>
            ) : null}
            {iconOnly ? <span className="sr-only">{option.label}</span> : option.label}
          </button>
        );
      })}
    </div>
  );
}
