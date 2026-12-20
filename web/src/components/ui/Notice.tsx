import type { ComponentPropsWithRef, ReactNode } from "react";
import { CircleAlert, Info, TriangleAlert } from "lucide-react";
import { cn } from "../../lib/utils";

export type NoticeTone = "info" | "warning" | "danger";

const tones = {
  info: { icon: Info, className: "bg-accent-subtle [&_svg]:text-accent" },
  warning: { icon: TriangleAlert, className: "bg-warning-subtle [&_svg]:text-warning" },
  danger: { icon: CircleAlert, className: "bg-danger-subtle [&_svg]:text-danger" },
} as const;

export interface NoticeProps extends ComponentPropsWithRef<"div"> {
  tone?: NoticeTone;
  children: ReactNode;
}

/** Inline callout for consequences a person must read before acting. Used sparingly. */
export function Notice({ tone = "info", className, children, ...props }: NoticeProps) {
  const { icon: Icon, className: toneClass } = tones[tone];
  return (
    <div
      role="note"
      className={cn("flex gap-3 rounded-lg px-4 py-3 text-sm text-label [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0", toneClass, className)}
      {...props}
    >
      <Icon aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
