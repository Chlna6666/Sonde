import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { BarChart2, PieChart as PieIcon } from "lucide-react";
import type { DistributionItem } from "../../lib/apiTypes";
import { formatDistributionName, formatNumber, formatPercent, safeNumber } from "../../lib/format";
import { SegmentedControl } from "../ui/SegmentedControl";
import { chartColor } from "./chartTheme";
import { ChartCard, ChartEmpty, ChartTooltip, useChartAnimation, Legend, type TooltipPayload } from "./ChartPrimitives";
import { DistributionList } from "./DistributionList";

type Slice = DistributionItem & { color: string };

export interface DonutCardProps {
  title: string;
  description?: string;
  items: ReadonlyArray<DistributionItem>;
  centerLabel: string;
  height?: number;
  className?: string;
}

/** Share of a whole. Ring by default; the header switch turns it into ranked bars. */
export function DonutCard({ title, description, items, centerLabel, height = 220, className }: DonutCardProps) {
  const { t } = useTranslation();
  const [view, setView] = useState<"donut" | "bars">("donut");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const animate = useChartAnimation();

  const slices: Slice[] = items
    .filter((item) => item.name.trim() && safeNumber(item.count) > 0)
    .slice(0, 8)
    .map((item, index) => ({ ...item, name: formatDistributionName(item.name), color: chartColor(index) }));
  const total = slices.reduce((sum, slice) => sum + safeNumber(slice.count), 0);
  const single = slices.length === 1;

  return (
    <ChartCard
      title={title}
      description={description}
      className={className}
      actions={
        <SegmentedControl
          size="sm"
          iconOnly
          label={t("charts.view")}
          value={view}
          onChange={setView}
          options={[
            { value: "donut", label: t("charts.donutView"), icon: <PieIcon /> },
            { value: "bars", label: t("charts.barView"), icon: <BarChart2 /> },
          ]}
        />
      }
    >
      {slices.length === 0 ? (
        <ChartEmpty label={t("charts.noData")} height={height} />
      ) : view === "bars" ? (
        <DistributionList items={slices} colorOf={(_, index) => chartColor(index)} maxHeight={height} />
      ) : (
        <>
          <div className="relative" style={{ height }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip
                  content={({ active, payload }: TooltipPayload) => {
                    const slice = payload?.[0]?.payload as Slice | undefined;
                    if (!active || !slice) return null;
                    return (
                      <ChartTooltip
                        title={slice.name}
                        rows={[
                          { label: t("charts.count"), value: formatNumber(slice.count), color: slice.color },
                          { label: t("charts.share"), value: formatPercent(total > 0 ? (slice.count / total) * 100 : 0) },
                        ]}
                      />
                    );
                  }}
                />
                <Pie
                  isAnimationActive={animate}
                  data={slices}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="66%"
                  outerRadius="92%"
                  paddingAngle={single ? 0 : 2}
                  cornerRadius={single ? 0 : 3}
                  stroke="none"
                  onMouseEnter={(_, index) => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                >
                  {slices.map((slice, index) => (
                    <Cell
                      key={`${slice.name}-${index}`}
                      fill={slice.color}
                      opacity={activeIndex === null || slices[activeIndex] === slice ? 1 : 0.3}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-2xl font-semibold tracking-tight text-label tabular-nums">{formatNumber(total)}</span>
              <span className="text-xs text-secondary">{centerLabel}</span>
            </div>
          </div>
          <Legend items={slices.map((slice) => ({ label: slice.name, color: slice.color }))} />
        </>
      )}
    </ChartCard>
  );
}
