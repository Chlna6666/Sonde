import type { ReactNode } from "react";
import { PlatformIcon } from "../PlatformIcon";
import { formatDistributionName, formatNumber, formatPercent, safeNumber } from "../../lib/format";
import { cn } from "../../lib/utils";

export interface DistributionRow {
  name: string;
  count: number;
  percentage: number;
}

export interface DistributionListProps {
  items: ReadonlyArray<DistributionRow>;
  /** Series color for a bar, given the row and its index. Defaults to the accent. */
  colorOf?: (item: DistributionRow, index: number) => string;
  /** Show the platform glyph before the name. */
  platformIcons?: boolean;
  maxHeight?: number;
  className?: string;
}

/** Share of a whole as a bar per row: name, bar, count, percent. Numbers are right-aligned. */
export function DistributionList({ items, colorOf, platformIcons = false, maxHeight, className }: DistributionListProps) {
  const total = items.reduce((sum, item) => sum + safeNumber(item.count), 0);

  return (
    <div className={cn("flex flex-col", className)} style={maxHeight ? { maxHeight, overflowY: "auto" } : undefined}>
      {items.map((item, index) => {
        const count = safeNumber(item.count);
        const percent = item.percentage > 0 ? item.percentage : total > 0 ? (count / total) * 100 : 0;
        return (
          <div key={item.name} className="flex items-center gap-3 py-1.5 text-xs">
            <span className="flex w-32 min-w-0 items-center gap-1.5 sm:w-40">
              {platformIcons ? <PlatformIcon platform={item.name} size={13} className="shrink-0 text-secondary" /> : null}
              <span className="truncate text-label" title={formatDistributionName(item.name)}>
                {formatDistributionName(item.name)}
              </span>
            </span>
            <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-fill">
              <span
                className="block h-full rounded-full transition-[width] duration-200 ease-out"
                style={{ width: `${Math.min(100, percent)}%`, background: colorOf?.(item, index) ?? "var(--accent)" }}
              />
            </span>
            <span className="w-16 shrink-0 text-right text-secondary tabular-nums">{formatNumber(count)}</span>
            <span className="w-12 shrink-0 text-right font-medium text-label tabular-nums">{formatPercent(percent)}</span>
          </div>
        );
      })}
    </div>
  );
}

export interface SeriesLegendItem {
  label: ReactNode;
  color: string;
}
