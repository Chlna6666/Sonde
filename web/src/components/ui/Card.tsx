import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "../../lib/utils";

/** Flat tonal surface with a hairline. The one level of separation between content groups. */
export function Card({ className, ...props }: ComponentPropsWithRef<"div">) {
  return <div className={cn("rounded-lg border border-border bg-card text-label", className)} {...props} />;
}

export interface CardHeaderProps extends Omit<ComponentPropsWithRef<"div">, "title"> {
  title?: ReactNode;
  description?: ReactNode;
  /** Trailing controls: icon buttons, a segmented control, a single secondary action. */
  actions?: ReactNode;
}

export function CardHeader({ title, description, actions, className, children, ...props }: CardHeaderProps) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-5 pt-4", className)} {...props}>
      <div className="min-w-0">
        {title ? <CardTitle>{title}</CardTitle> : null}
        {description ? <CardDescription>{description}</CardDescription> : null}
        {children}
      </div>
      {/* min-w-0 lets a wide trailing control (e.g. a segmented filter) scroll inside itself instead of clipping at the card edge. */}
      {actions ? <div className="ml-auto flex min-w-0 max-w-full shrink items-center justify-end gap-2">{actions}</div> : null}
    </div>
  );
}

export function CardTitle({ className, ...props }: ComponentPropsWithRef<"h2">) {
  return <h2 className={cn("text-base font-semibold tracking-tight text-label", className)} {...props} />;
}

export function CardDescription({ className, ...props }: ComponentPropsWithRef<"p">) {
  return <p className={cn("mt-1 text-sm text-secondary", className)} {...props} />;
}

export function CardContent({ className, ...props }: ComponentPropsWithRef<"div">) {
  return <div className={cn("px-5 pb-5", className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentPropsWithRef<"div">) {
  return <div className={cn("flex flex-wrap items-center justify-between gap-4 border-t border-separator px-5 py-3", className)} {...props} />;
}
