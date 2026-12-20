import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

export interface DescriptionItem {
  label: ReactNode;
  value: ReactNode;
  mono?: boolean;
}

/** Label/value pairs under a single surface, one hairline between rows. */
export function DescriptionList({ items, className }: { items: DescriptionItem[]; className?: string }) {
  return (
    <dl className={cn("divide-y divide-separator", className)}>
      {items.map((item, index) => (
        <div key={index} className="flex items-start justify-between gap-4 py-2.5">
          <dt className="shrink-0 text-sm text-secondary">{item.label}</dt>
          <dd className={cn("min-w-0 text-right text-sm text-label break-all", item.mono && "font-mono text-xs")}>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
