import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../../lib/utils";

export interface TabOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Optional trailing count or status marker. */
  badge?: ReactNode;
}

export interface TabsProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly TabOption<T>[];
  /** Accessible name for the tab list. */
  label: string;
  className?: string;
}

/**
 * Underlined section tabs (shadcn/Radix pattern). The active tab is marked by text weight,
 * an accent underline and aria-selected; arrow keys move between tabs without changing order.
 */
export function Tabs<T extends string>({ value, onChange, options, label, className }: TabsProps<T>) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const count = options.length;
    if (count === 0) return;
    const current = Math.max(0, options.findIndex((option) => option.value === value));
    let next = current;
    if (event.key === "ArrowRight") next = (current + 1) % count;
    else if (event.key === "ArrowLeft") next = (current - 1 + count) % count;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = count - 1;
    else return;
    event.preventDefault();
    onChange(options[next].value);
    buttons.current[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn("flex gap-1 overflow-x-auto border-b border-border", className)}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap px-3 text-sm transition-colors duration-150 ease-out outline-none",
              "focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-focus",
              selected
                ? "font-semibold text-label after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-accent"
                : "font-medium text-secondary hover:text-label",
            )}
          >
            {option.label}
            {option.badge !== undefined ? (
              <span className="rounded-full bg-fill px-1.5 text-caption font-medium text-secondary tabular-nums">{option.badge}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
