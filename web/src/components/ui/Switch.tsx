import type { ComponentPropsWithRef } from "react";
import { cn } from "../../lib/utils";

export interface SwitchProps extends Omit<ComponentPropsWithRef<"button">, "onChange" | "children"> {
  checked: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** Accessible name. */
  label: string;
}

/** Toggle in the platform style: the thumb slides, the track takes the accent when on. */
export function Switch({ checked, onCheckedChange, label, className, ...props }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={(event) => {
        props.onClick?.(event);
        if (!event.defaultPrevented) onCheckedChange?.(!checked);
      }}
      className={cn(
        "relative inline-flex h-[26px] w-[42px] shrink-0 items-center rounded-full transition-colors duration-200 ease-out",
        // Generous invisible hit area for thumbs without enlarging the visible track.
        "before:absolute before:-inset-x-1 before:-inset-y-2 before:content-['']",
        "bg-fill-hover aria-checked:bg-accent disabled:pointer-events-none disabled:opacity-45",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          "absolute left-[2px] size-[22px] rounded-full bg-white shadow-thumb transition-transform duration-200 ease-out",
          checked && "translate-x-4",
        )}
      />
    </button>
  );
}
