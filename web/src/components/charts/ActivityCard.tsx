import { useTranslation } from "react-i18next";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ActivityPoint, ActivityStats } from "../../lib/apiTypes";
import { formatCompactDuration, formatDuration, formatNumber, formatPercent } from "../../lib/format";
import { cn } from "../../lib/utils";
import { StatTile } from "../ui/StatTile";
import { ACTIVE_DOT, AXIS_TICK, CURSOR_STROKE, GRID_STROKE, chartColor, compactNumber } from "./chartTheme";
import { ChartCard, ChartEmpty, ChartTooltip, useChartAnimation, Legend, type TooltipPayload } from "./ChartPrimitives";

interface CumulativeDatum {
  tick: string;
  full: string;
  window: number;
  lifetime: number;
}

const windowColor = chartColor(0);
const lifetimeColor = chartColor(3);

function CumulativeChart({
  title,
  points,
  format,
  axisFormat,
  allowDecimals = true,
  height = 200,
}: {
  title: string;
  points: ReadonlyArray<{ bucket: string; window: number; lifetime: number }>;
  format: (value: number) => string;
  axisFormat: (value: number) => string;
  allowDecimals?: boolean;
  height?: number;
}) {
  const { t } = useTranslation();
  const animate = useChartAnimation();
  const data: CumulativeDatum[] = points.map((point) => ({
    tick: point.bucket.length > 10 ? point.bucket.slice(11) : point.bucket.length > 7 ? point.bucket.slice(5) : point.bucket,
    full: point.bucket,
    window: point.window,
    lifetime: point.lifetime,
  }));
  const hasData = data.some((row) => row.window > 0 || row.lifetime > 0);
  const windowLabel = t("activity.chartWindow");
  const lifetimeLabel = t("activity.chartLifetime");

  return (
    <ChartCard title={title}>
      {data.length === 0 || !hasData ? (
        <ChartEmpty label={t("activity.noData")} height={height} />
      ) : (
        <>
          <ResponsiveContainer width="100%" height={height}>
            <LineChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={GRID_STROKE} />
              <XAxis dataKey="tick" tick={AXIS_TICK} tickLine={false} axisLine={false} minTickGap={28} tickMargin={8} />
              <YAxis
                domain={[0, "dataMax"]}
                allowDecimals={allowDecimals}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                width={48}
                tickFormatter={axisFormat}
              />
              <Tooltip
                cursor={{ stroke: CURSOR_STROKE, strokeWidth: 1 }}
                content={({ active, payload }: TooltipPayload) => {
                  const row = payload?.[0]?.payload as CumulativeDatum | undefined;
                  if (!active || !row) return null;
                  return (
                    <ChartTooltip
                      title={row.full}
                      rows={[
                        { label: windowLabel, value: format(row.window), color: windowColor },
                        { label: lifetimeLabel, value: format(row.lifetime), color: lifetimeColor },
                      ]}
                    />
                  );
                }}
              />
              <Line isAnimationActive={animate} type="monotone" dataKey="window" stroke={windowColor} strokeWidth={2} dot={false} activeDot={{ ...ACTIVE_DOT, fill: windowColor }} />
              <Line
                isAnimationActive={animate}
                type="monotone"
                dataKey="lifetime"
                stroke={lifetimeColor}
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={false}
                activeDot={{ ...ACTIVE_DOT, fill: lifetimeColor }}
              />
            </LineChart>
          </ResponsiveContainer>
          <Legend
            items={[
              { label: windowLabel, color: windowColor },
              { label: lifetimeLabel, color: lifetimeColor },
            ]}
          />
        </>
      )}
    </ChartCard>
  );
}

export interface ActivityCardProps {
  activity: ActivityStats;
  className?: string;
}

/** Active duration and sessions as the server observed them, for the window and over lifetime. */
export function ActivityCard({ activity, className }: ActivityCardProps) {
  const { t } = useTranslation();
  const { summary, trend } = activity;

  const tiles = [
    { label: t("activity.windowActiveTime"), value: formatDuration(summary.activeMillis) },
    { label: t("activity.cumulativeActiveTime"), value: formatDuration(summary.lifetimeActiveMillis) },
    { label: t("activity.windowSessions"), value: formatNumber(summary.sessions) },
    { label: t("activity.cumulativeSessions"), value: formatNumber(summary.lifetimeSessions) },
    { label: t("activity.avgSession"), value: formatDuration(summary.averageSessionMillis) },
    { label: t("activity.avgActivePerDevice"), value: formatDuration(summary.averageActiveMillisPerDevice) },
    { label: t("activity.stickiness"), value: formatPercent(summary.stickinessPct) },
    {
      label: t("activity.coverage"),
      value: formatPercent(summary.measurementCoveragePct),
      hint: t("activity.coverageDetail", { count: summary.measuredDevices }),
    },
  ];

  const activeTrend = trend.map((point: ActivityPoint) => ({
    bucket: point.bucket,
    window: point.cumulativeActiveMillis,
    lifetime: point.lifetimeCumulativeActiveMillis,
  }));
  const sessionTrend = trend.map((point: ActivityPoint) => ({
    bucket: point.bucket,
    window: point.cumulativeSessions,
    lifetime: point.lifetimeCumulativeSessions,
  }));

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 2xl:grid-cols-8">
        {tiles.map((tile) => (
          <StatTile key={tile.label} size="sm" label={tile.label} value={tile.value} hint={tile.hint} className="px-3 py-3" />
        ))}
      </div>

      {summary.measuredDevices > 0 && summary.measurementCoveragePct < 100 ? (
        <p className="text-xs text-secondary">{t("activity.coverageHint", { pct: formatPercent(summary.measurementCoveragePct) })}</p>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-2">
        <CumulativeChart title={t("activity.chartActiveTitle")} points={activeTrend} format={formatDuration} axisFormat={formatCompactDuration} />
        <CumulativeChart title={t("activity.chartSessionTitle")} points={sessionTrend} format={formatNumber} axisFormat={compactNumber} allowDecimals={false} />
      </div>
    </div>
  );
}
