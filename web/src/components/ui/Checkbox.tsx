import type { ComponentPropsWithRef } from "react";
import { Check, Minus } from "lucide-react";
import { cn } from "../../lib/utils";

export interface CheckboxProps extends Omit<ComponentPropsWithRef<"button">, "onChange" | "children"> {
  checked: boolean;
  onCheckedChange?: (checked: boolean) => void;
  indeterminate?: boolean;
  /** Accessible name. */
  label: string;
}

export function Checkbox({ checked, onCheckedChange, indeterminate = false, label, className, ...props }: CheckboxProps) {
  const on = checked || indeterminate;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? "mixed" : checked}
      aria-label={label}
      onClick={(event) => {
        props.onClick?.(event);
        if (!event.defaultPrevented) onCheckedChange?.(indeterminate ? true : !checked);
      }}
      className={cn(
        "relative inline-flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border transition-colors duration-150 ease-out",
        // Expands the tap area without changing the visual box; important in dense tables.
        "before:absolute before:-inset-2 before:content-[''] pointer-coarse:before:-inset-3",
        "disabled:pointer-events-none disabled:opacity-45",
        on ? "border-accent bg-accent text-on-accent" : "border-separator bg-card hover:bg-fill-hover",
        className,
      )}
      {...props}
    >
      {indeterminate ? (
        <Minus className="size-3" aria-hidden />
      ) : checked ? (
        <Check className="size-3 animate-popover-in" aria-hidden />
      ) : null}
    </button>
  );
}
