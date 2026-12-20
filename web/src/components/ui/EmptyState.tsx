import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "../../lib/utils";

export interface EmptyStateProps extends Omit<ComponentPropsWithRef<"div">, "title"> {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** The one thing a person can do from here. */
  action?: ReactNode;
}

/** One sentence, one action. Sits directly on the parent surface. */
export function EmptyState({ icon, title, description, action, className, ...props }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)} {...props}>
      {icon ? (
        <div aria-hidden className="mb-3 flex size-10 items-center justify-center rounded-lg bg-fill text-secondary [&_svg]:size-5">
          {icon}
        </div>
      ) : null}
      <h3 className="text-base font-semibold text-label">{title}</h3>
      {description ? <p className="mt-1 max-w-sm text-sm text-secondary">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
