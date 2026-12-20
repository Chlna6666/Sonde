import { useEffect, useState, useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardHeader } from "../ui/Card";
import { cn } from "../../lib/utils";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** Whether charts may animate. Off whenever the visitor asked the system to reduce motion. */
export function useChartAnimation(): boolean {
  const [animate, setAnimate] = useState(() => typeof window.matchMedia !== "function" || !window.matchMedia(REDUCED_MOTION).matches);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(REDUCED_MOTION);
    const onChange = () => setAnimate(!query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return animate;
}

/** A gradient id must be a valid fragment identifier: React ids contain colons. */
export function useGradientId(name: string): string {
  return `${name}-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
}

export interface ChartCardProps {
  title: ReactNode;
  description?: ReactNode;
  /** Trailing controls in the header: a view switch or a filter. */
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** Title, one line of context, controls, then the chart. Chart padding is tighter than body padding. */
export function ChartCard({ title, description, actions, className, children }: ChartCardProps) {
  return (
    <Card className={cn("flex min-w-0 flex-col", className)}>
      <CardHeader title={title} description={description} actions={actions} />
      <div className="min-w-0 flex-1 px-4 pb-4 pt-3">{children}</div>
    </Card>
  );
}

/** Quiet placeholder that keeps the chart's height while there is nothing to plot. */
export function ChartEmpty({ label, height = 240 }: { label: string; height?: number | string }) {
  return (
    <div className="flex items-center justify-center text-sm text-tertiary" style={{ height: typeof height === "number" ? `${height}px` : height }}>
      {label}
    </div>
  );
}

/** Series key under a chart: one dot and one name per series. */
export function Legend({ items, className }: { items: Array<{ label: ReactNode; color: string }>; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-x-4 gap-y-1 px-1 pt-2 text-xs text-secondary", className)}>
      {items.map((item, index) => (
        <li key={index} className="flex min-w-0 items-center gap-1.5">
          <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: item.color }} />
          <span className="truncate">{item.label}</span>
        </li>
      ))}
    </ul>
  );
}

/** Tooltip surface shared by every chart. Rows are label/value pairs with an optional series dot. */
export interface TooltipRow {
  label: ReactNode;
  value: ReactNode;
  color?: string;
}

export function ChartTooltip({ title, rows }: { title?: ReactNode; rows: TooltipRow[] }) {
  return (
    <div className="min-w-36 rounded-lg border border-border bg-elevated px-3 py-2 text-xs shadow-popover">
      {title ? <div className="mb-1.5 font-medium text-label">{title}</div> : null}
      <dl className="flex flex-col gap-1">
        {rows.map((row, index) => (
          <div key={index} className="flex items-center justify-between gap-4">
            <dt className="flex min-w-0 items-center gap-1.5 text-secondary">
              {row.color ? <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: row.color }} /> : null}
              <span className="truncate">{row.label}</span>
            </dt>
            <dd className="font-medium text-label tabular-nums">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** What recharts hands to a custom tooltip; only the fields this app reads. */
export interface TooltipPayload {
  active?: boolean;
  label?: string | number;
  payload?: ReadonlyArray<{ value?: unknown; name?: unknown; color?: string; payload?: unknown }>;
}

export function useNoChartData(): string {
  return useTranslation().t("charts.noData");
}
