import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import { cn } from "../../lib/utils";

export const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-semibold",
    "transition duration-150 ease-out active:scale-[0.96] disabled:active:scale-100",
    "disabled:pointer-events-none disabled:opacity-45",
    "[&_svg]:size-4 [&_svg]:shrink-0",
  ].join(" "),
  {
    variants: {
      variant: {
        primary: "bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-pressed",
        secondary: "bg-fill text-label hover:bg-fill-hover active:bg-pressed",
        plain: "text-accent hover:bg-accent-subtle",
        danger: "bg-danger text-inverse hover:bg-danger-hover",
        dangerPlain: "text-danger hover:bg-danger-subtle",
      },
      size: {
        sm: "h-7 px-3 text-xs",
        md: "h-8 px-3.5 text-sm",
        lg: "pointer-coarse:h-11 h-10 px-4 text-sm",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Leading glyph; sized to the shared icon size regardless of what the caller passes. */
  icon?: ReactNode;
  /** Replaces the icon with a spinner and disables the button while keeping its width. */
  loading?: boolean;
}

export function Button({ className, variant, size, icon, loading = false, type = "button", children, ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} disabled={props.disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading ? <LoaderCircle className="animate-spin" aria-hidden /> : icon ? <span aria-hidden>{icon}</span> : null}
      {children}
    </button>
  );
}
