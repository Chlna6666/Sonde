import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { cn } from "../../lib/utils";

export interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  /** Page-level actions. One primary action at most; the rest secondary. */
  actions?: ReactNode;
  /** Controls that scope the whole page: filters, range switches. */
  toolbar?: ReactNode;
  /** Leading "back to" link for detail pages. */
  back?: { to: string; label: string };
  className?: string;
}

/** Large title, one line of context, and the actions for the whole page. */
export function PageHeader({ title, description, actions, toolbar, back, className }: PageHeaderProps) {
  return (
    <header className={cn("flex flex-col gap-4", className)}>
      {back ? (
        <Link
          to={back.to}
          className="inline-flex items-center gap-1 text-sm text-accent transition-opacity hover:opacity-70 sm:self-start"
        >
          <ChevronLeft className="size-4" aria-hidden />
          {back.label}
        </Link>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-[-0.015em] text-label sm:text-2xl">{title}</h1>
          {description ? <p className="mt-1 max-w-2xl text-sm text-secondary">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {toolbar ? <div className="flex flex-wrap items-center gap-2">{toolbar}</div> : null}
    </header>
  );
}
