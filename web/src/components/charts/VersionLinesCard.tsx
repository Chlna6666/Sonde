import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { VersionSeries } from "../../lib/apiTypes";
import { formatNumber } from "../../lib/format";
import { ACTIVE_DOT, AXIS_TICK, CURSOR_STROKE, GRID_STROKE, chartColor, compactNumber, shortDayLabel } from "./chartTheme";
import { ChartCard, ChartEmpty, ChartTooltip, useChartAnimation, Legend, type TooltipPayload } from "./ChartPrimitives";

/** Beyond this many lines the chart stops being readable; the rest are listed as "more". */
const MAX_SERIES = 6;

export interface VersionLinesCardProps {
  title: ReactNode;
  description?: ReactNode;
  series: ReadonlyArray<VersionSeries>;
  valueLabel: string;
  height?: number;
  emptyLabel?: string;
  className?: string;
}

/** Several series over the same days, compared on one axis. */
export function VersionLinesCard({
  title,
  description,
  series: allSeries,
  valueLabel,
  height = 240,
  emptyLabel,
  className,
}: VersionLinesCardProps) {
  const { t } = useTranslation();
  const series = allSeries.filter((item) => item.data.length > 0).slice(0, MAX_SERIES);
  const animate = useChartAnimation();

  const days = Array.from(new Set(series.flatMap((item) => item.data.map((point) => point.day)))).sort();
  // Version strings contain dots, which recharts would read as a path: use positional keys.
  const data = days.map((day) => {
    const row: Record<string, number | string> = { tick: shortDayLabel(day), full: day };
    series.forEach((item, index) => {
      row[`s${index}`] = item.data.find((point) => point.day === day)?.count ?? 0;
    });
    return row;
  });

  return (
    <ChartCard title={title} description={description} className={className}>
      {series.length === 0 || data.length === 0 ? (
        <ChartEmpty label={emptyLabel ?? t("charts.noData")} height={height} />
      ) : (
        <>
          <ResponsiveContainer width="100%" height={height}>
            <LineChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={GRID_STROKE} />
              <XAxis dataKey="tick" tick={AXIS_TICK} tickLine={false} axisLine={false} minTickGap={28} tickMargin={8} />
              <YAxis domain={[0, "dataMax"]} tick={AXIS_TICK} tickLine={false} axisLine={false} width={44} tickFormatter={compactNumber} allowDecimals={false} />
              <Tooltip
                cursor={{ stroke: CURSOR_STROKE, strokeWidth: 1 }}
                content={({ active, payload, label }: TooltipPayload) => {
                  // Payload entries follow the line order, so the index identifies the series.
                  const rows = (payload ?? [])
                    .map((entry, index) => ({ entry, index, item: series[index] }))
                    .filter(({ entry, item }) => item && Number(entry.value) > 0);
                  if (!active || rows.length === 0) return null;
                  return (
                    <ChartTooltip
                      title={String(label)}
                      rows={rows.map(({ entry, index, item }) => ({
                        label: item.version,
                        value: formatNumber(Number(entry.value)),
                        color: chartColor(index),
                      }))}
                    />
                  );
                }}
              />
              {series.map((item, index) => (
                <Line
                  isAnimationActive={animate}
                  key={item.version}
                  type="monotone"
                  dataKey={`s${index}`}
                  stroke={chartColor(index)}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ ...ACTIVE_DOT, fill: chartColor(index) }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
          <Legend items={series.map((item, index) => ({ label: item.version, color: chartColor(index) }))} />
          {allSeries.length > MAX_SERIES ? (
            <p className="px-1 pt-1 text-caption text-tertiary">{t("charts.moreSeries", { count: allSeries.length - MAX_SERIES })}</p>
          ) : null}
        </>
      )}
    </ChartCard>
  );
}
