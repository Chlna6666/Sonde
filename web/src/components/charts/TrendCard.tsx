import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Area, AreaChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ACTIVE_DOT, AXIS_TICK, CURSOR_STROKE, GRID_STROKE, chartColor, compactNumber, shortDayLabel } from "./chartTheme";
import { ChartCard, ChartEmpty, ChartTooltip, useChartAnimation, Legend, useGradientId, type TooltipPayload } from "./ChartPrimitives";
import { formatNumber, safeNumber } from "../../lib/format";

export interface TrendPoint {
  label: string;
  value: number;
  secondaryValue?: number;
}

interface TrendDatum {
  tick: string;
  full: string;
  value: number;
  secondaryValue?: number;
}

export interface TrendCardProps {
  title: ReactNode;
  description?: ReactNode;
  data: ReadonlyArray<TrendPoint>;
  valueLabel: string;
  /** Draws a second, dashed series when provided. */
  secondaryLabel?: string;
  centerLabel?: string;
  height?: number;
  emptyLabel?: string;
  className?: string;
}

/** One quantity over time as an area, with an optional dashed companion series. */
export function TrendCard({
  title,
  description,
  data: points,
  valueLabel,
  secondaryLabel,
  height = 240,
  emptyLabel,
  className,
}: TrendCardProps) {
  const { t } = useTranslation();
  const gradientId = useGradientId("trend");
  const animate = useChartAnimation();
  const primary = chartColor(0);
  const secondary = chartColor(3);

  const data: TrendDatum[] = points.map((point) => ({
    tick: shortDayLabel(point.label),
    full: point.label,
    value: safeNumber(point.value),
    secondaryValue: point.secondaryValue === undefined ? undefined : safeNumber(point.secondaryValue),
  }));
  const hasSecondary = Boolean(secondaryLabel);
  const hasData = data.some((row) => row.value > 0 || (row.secondaryValue ?? 0) > 0);

  return (
    <ChartCard title={title} description={description} className={className}>
      {!hasData ? (
        <ChartEmpty label={emptyLabel ?? t("charts.noData")} height={height} />
      ) : (
        <>
          <ResponsiveContainer width="100%" height={height}>
            <AreaChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={primary} stopOpacity={0.3} />
                  <stop offset="100%" stopColor={primary} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke={GRID_STROKE} />
              <XAxis dataKey="tick" tick={AXIS_TICK} tickLine={false} axisLine={false} minTickGap={28} tickMargin={8} />
              <YAxis
                domain={[0, "dataMax"]}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                width={44}
                tickFormatter={compactNumber}
                allowDecimals={false}
              />
              <Tooltip
                cursor={{ stroke: CURSOR_STROKE, strokeWidth: 1 }}
                content={({ active, payload }: TooltipPayload) => {
                  const row = payload?.[0]?.payload as TrendDatum | undefined;
                  if (!active || !row) return null;
                  return (
                    <ChartTooltip
                      title={row.full}
                      rows={[
                        { label: valueLabel, value: formatNumber(row.value), color: primary },
                        ...(hasSecondary && row.secondaryValue !== undefined
                          ? [{ label: secondaryLabel, value: formatNumber(row.secondaryValue), color: secondary }]
                          : []),
                      ]}
                    />
                  );
                }}
              />
              <Area
                isAnimationActive={animate}
                type="monotone"
                dataKey="value"
                stroke={primary}
                strokeWidth={2}
                fill={`url(#${gradientId})`}
                dot={false}
                activeDot={{ ...ACTIVE_DOT, fill: primary }}
              />
              {hasSecondary ? (
                <Line
                  isAnimationActive={animate}
                  type="monotone"
                  dataKey="secondaryValue"
                  stroke={secondary}
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={false}
                  activeDot={{ ...ACTIVE_DOT, fill: secondary }}
                />
              ) : null}
            </AreaChart>
          </ResponsiveContainer>
          <Legend
            items={[
              { label: valueLabel, color: primary },
              ...(hasSecondary ? [{ label: secondaryLabel, color: secondary }] : []),
            ]}
          />
        </>
      )}
    </ChartCard>
  );
}
