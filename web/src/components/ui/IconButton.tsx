import type { ButtonHTMLAttributes, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "../../lib/utils";
import { Tooltip } from "./Tooltip";

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Accessible name; also shown as the tooltip. */
  label: string;
  icon: ReactNode;
  variant?: "plain" | "secondary" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  tooltip?: boolean;
}

const iconButtonVariants = {
  plain: "text-secondary hover:bg-hover hover:text-label active:bg-pressed",
  secondary: "bg-fill text-label hover:bg-fill-hover active:bg-pressed",
  danger: "text-danger hover:bg-danger-subtle",
} as const;

const iconButtonSizes = {
  sm: "size-7 pointer-coarse:size-10 [&_svg]:size-4",
  md: "size-8 pointer-coarse:size-10 [&_svg]:size-4",
  lg: "pointer-coarse:size-11 size-9 [&_svg]:size-[18px]",
} as const;

/** Icon-only control: 28–36px visually, 44px where a coarse pointer needs it. */
export function IconButton({
  label,
  icon,
  variant = "plain",
  size = "md",
  loading = false,
  tooltip = true,
  className,
  type = "button",
  ...props
}: IconButtonProps) {
  const button = (
    <button
      type={type}
      aria-label={label}
      aria-busy={loading || undefined}
      disabled={props.disabled || loading}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-md transition duration-150 ease-out active:scale-[0.96] disabled:active:scale-100 disabled:pointer-events-none disabled:opacity-45",
        iconButtonVariants[variant],
        iconButtonSizes[size],
        className,
      )}
      {...props}
    >
      {loading ? <LoaderCircle className="animate-spin" aria-hidden /> : icon}
    </button>
  );
  return tooltip ? <Tooltip content={label}>{button}</Tooltip> : button;
}
