import type { ComponentPropsWithRef, ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { formatChangePercent } from "../../lib/format";
import { cn } from "../../lib/utils";

export interface StatTileProps extends ComponentPropsWithRef<"div"> {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  /** Signed percentage change against the previous period. */
  trend?: number | null;
  /** "sm" is for dense rows of eight or more tiles. */
  size?: "md" | "sm";
}

function Trend({ value }: { value: number }) {
  const up = value > 0;
  const flat = value === 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-xs font-medium tabular-nums",
        flat ? "text-secondary" : up ? "text-success" : "text-danger",
      )}
    >
      {up ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />}
      {up ? "+" : "-"}
      {formatChangePercent(value)}%
    </span>
  );
}

/** One number and what it measures. The number carries the weight; nothing else is colored. */
export function StatTile({ label, value, hint, trend, size = "md", className, ...props }: StatTileProps) {
  const showTrend = trend !== undefined && trend !== null;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1 rounded-lg border border-border bg-card px-4 py-4", className)} {...props}>
      <span className="truncate text-xs text-secondary">{label}</span>
      <span className={cn("truncate font-semibold tracking-tight text-label tabular-nums", size === "sm" ? "text-xl" : "text-2xl")}>
        {value}
      </span>
      {showTrend || hint ? (
        <div className="flex min-w-0 items-center gap-2 text-xs text-tertiary">
          {showTrend ? <Trend value={trend} /> : null}
          {hint ? <span className="truncate">{hint}</span> : null}
        </div>
      ) : null}
    </div>
  );
}
