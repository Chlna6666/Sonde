import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DistributionItem } from "../../lib/apiTypes";
import { formatNumber, formatPercent } from "../../lib/format";
import { SegmentedControl } from "../ui/SegmentedControl";
import { PlatformIcon, getPlatformColor, getPlatformFamily, type PlatformFamily } from "../PlatformIcon";
import { AXIS_TICK, CURSOR_STROKE, GRID_STROKE, compactNumber } from "./chartTheme";
import { ChartCard, ChartEmpty, ChartTooltip, useChartAnimation, type TooltipPayload } from "./ChartPrimitives";

type FamilyOption = "all" | PlatformFamily;

interface BuildBar {
  name: string;
  displayName: string;
  count: number;
  percentage: number;
}

function displayPlatform(name: string): string {
  return name.replace(/^Win\s*/i, "Win ").replace(/^Linux\s*/i, "");
}

export interface BuildsCardProps {
  title: ReactNode;
  description?: ReactNode;
  items: ReadonlyArray<DistributionItem>;
  height?: number;
  className?: string;
}

/** Operating-system builds as bars, one bar per build, filtered by platform family. */
export function BuildsCard({ title, description, items, height = 260, className }: BuildsCardProps) {
  const { t } = useTranslation();
  const [family, setFamily] = useState<FamilyOption>("all");
  const animate = useChartAnimation();

  const named = useMemo(() => items.filter((item) => item.name.trim() && item.name.toLowerCase() !== "unknown"), [items]);

  const byFamily = useMemo(() => {
    const groups: Record<PlatformFamily, DistributionItem[]> = { windows: [], linux: [], macos: [], mobile: [], unknown: [] };
    for (const item of named) groups[getPlatformFamily(item.name)].push(item);
    return groups;
  }, [named]);

  const { windows, linux, macos, mobile, unknown } = byFamily;
  const top = (list: DistributionItem[], count: number) => list.slice(0, count);

  const shown: DistributionItem[] = useMemo(() => {
    if (family !== "all") return byFamily[family].slice(0, 10);
    // Across families keep a balanced picture instead of letting one platform fill the chart.
    if (windows.length && linux.length) {
      return [...top(windows, 5), ...top(linux, 5), ...top([...macos, ...mobile, ...unknown], 2)];
    }
    return named.slice(0, 10);
  }, [family, byFamily, windows, linux, macos, mobile, unknown, named]);

  const bars: BuildBar[] = shown.map((item) => ({
    name: item.name,
    displayName: displayPlatform(item.name),
    count: item.count,
    percentage: item.percentage,
  }));

  const options = [
    { value: "all" as const, label: `${t("builds.allSystems")} ${named.length}` },
    ...(windows.length ? [{ value: "windows" as const, label: `Windows ${windows.length}` }] : []),
    ...(linux.length ? [{ value: "linux" as const, label: `Linux ${linux.length}` }] : []),
    ...(macos.length ? [{ value: "macos" as const, label: `macOS ${macos.length}` }] : []),
    ...(mobile.length ? [{ value: "mobile" as const, label: `${t("builds.mobile")} ${mobile.length}` }] : []),
  ];

  return (
    <ChartCard
      title={title}
      description={description}
      className={className}
      actions={<SegmentedControl<FamilyOption> size="sm" label={t("builds.filter")} value={family} onChange={setFamily} options={options} />}
    >
      {bars.length === 0 ? (
        <ChartEmpty label={t("charts.noOS")} height={height} />
      ) : (
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={bars} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID_STROKE} />
            <XAxis
              dataKey="displayName"
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              interval={0}
              angle={-30}
              textAnchor="end"
              height={52}
              tickMargin={6}
            />
            <YAxis domain={[0, "dataMax"]} tick={AXIS_TICK} tickLine={false} axisLine={false} width={40} tickFormatter={compactNumber} allowDecimals={false} />
            <Tooltip
              cursor={{ fill: "var(--bg-hover)" }}
              content={({ active, payload }: TooltipPayload) => {
                const bar = payload?.[0]?.payload as BuildBar | undefined;
                if (!active || !bar) return null;
                return (
                  <ChartTooltip
                    title={
                      <span className="inline-flex items-center gap-1.5">
                        <PlatformIcon platform={bar.name} size={13} />
                        {bar.name}
                      </span>
                    }
                    rows={[
                      { label: t("charts.count"), value: formatNumber(bar.count) },
                      { label: t("charts.share"), value: formatPercent(bar.percentage) },
                    ]}
                  />
                );
              }}
            />
            <Bar isAnimationActive={animate} dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={36}>
              {bars.map((bar) => (
                <Cell key={bar.name} fill={getPlatformColor(bar.name)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
