import type { ComponentPropsWithRef } from "react";
import { cn } from "../../lib/utils";

export type BadgeVariant = "neutral" | "accent" | "success" | "warning" | "danger";

const tones: Record<BadgeVariant, string> = {
  neutral: "bg-fill text-secondary",
  accent: "bg-accent-subtle text-accent",
  success: "bg-success-subtle text-success",
  warning: "bg-warning-subtle text-warning",
  danger: "bg-danger-subtle text-danger",
};

export interface BadgeProps extends ComponentPropsWithRef<"span"> {
  variant?: BadgeVariant;
  size?: "sm" | "md";
  /** Leading status dot in the badge's own color. */
  dot?: boolean;
}

/** Status pill: sentence case, one tone per meaning. Never used as decoration. */
export function Badge({ variant = "neutral", size = "md", dot = false, className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full font-medium",
        size === "sm" ? "h-[18px] px-1.5 text-caption" : "h-5 px-2 text-xs",
        tones[variant],
        className,
      )}
      {...props}
    >
      {dot ? <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" /> : null}
      <span className="truncate">{children}</span>
    </span>
  );
}
