import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityCard } from "../../components/charts/ActivityCard";
import { BuildsCard } from "../../components/charts/BuildsCard";
import { DonutCard } from "../../components/charts/DonutCard";
import { OperatingSystemsCard } from "../../components/charts/OperatingSystemsCard";
import { TrendCard } from "../../components/charts/TrendCard";
import { VersionLinesCard } from "../../components/charts/VersionLinesCard";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { Skeleton } from "../../components/ui/Skeleton";
import { StatTile } from "../../components/ui/StatTile";
import { api } from "../../lib/api";
import type { ApplicationStats } from "../../lib/apiTypes";
import { formatNumber } from "../../lib/format";
import { useRequest } from "../../lib/hooks";
import { applicationPath, type ApplicationTabProps } from "./shared";

type Range = "7" | "30" | "90";

const ranges = [
  { value: "7", labelKey: "overview.rangeDays7" },
  { value: "30", labelKey: "overview.rangeDays30" },
  { value: "90", labelKey: "applications.rangeDays90" },
] as const;

/** Everything the server knows about one application, for the chosen window. */
export function ApplicationOverviewTab({ application }: ApplicationTabProps) {
  const { t } = useTranslation();
  const [range, setRange] = useState<Range>("30");
  const [stats, setStats] = useState<ApplicationStats | null>(null);
  const { loading, error, run } = useRequest();

  const load = useCallback(() => {
    void run(() => api<ApplicationStats>(`${applicationPath(application.id)}/stats?days=${range}`), setStats, t("common.error"));
  }, [application.id, range, run, t]);

  useEffect(() => {
    load();
  }, [load]);

  const tiles = stats
    ? [
        { label: t("applications.totalEvents"), value: stats.overview.totalEvents, trend: stats.growth.eventsGrowthPct },
        { label: t("overview.totalUsers"), value: stats.overview.totalUsers, trend: stats.growth.usersGrowthPct },
        { label: t("applications.activeUsers"), value: stats.overview.activeUsers },
        { label: t("overview.dau"), value: stats.overview.dau },
        { label: t("overview.mau"), value: stats.overview.mau },
        { label: t("applications.totalErrors"), value: stats.overview.totalErrors },
      ]
    : [];

  return (
    <div aria-busy={loading} className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold text-label">{t("applications.telemetry")}</h2>
        <SegmentedControl<Range>
          size="sm"
          label={t("overview.range")}
          value={range}
          onChange={setRange}
          options={ranges.map((item) => ({ value: item.value, label: t(item.labelKey) }))}
        />
      </div>

      {error ? (
        <div className="flex flex-col items-start gap-3">
          <Notice tone="danger">{error}</Notice>
          <Button size="sm" variant="secondary" onClick={load}>
            {t("common.retry")}
          </Button>
        </div>
      ) : !stats ? (
        <Skeleton className="h-[520px]" />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {tiles.map((tile) => (
              <StatTile key={tile.label} label={tile.label} value={formatNumber(tile.value)} trend={tile.trend} />
            ))}
          </div>
          <TrendCard
            title={t("overview.eventsTrend")}
            description={t("overview.eventsTrendDesc")}
            data={stats.trend.map((point) => ({ label: point.day, value: point.events, secondaryValue: point.users }))}
            valueLabel={t("overview.events")}
            secondaryLabel={t("overview.activeUsers")}
          />
          <div className="grid gap-4 xl:grid-cols-2">
            <DonutCard title={t("overview.appVersions")} items={stats.appVersions} centerLabel={t("charts.total")} />
            <DonutCard title={t("overview.osFamilies")} items={stats.osFamilies} centerLabel={t("charts.total")} />
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <OperatingSystemsCard
              title={t("applications.operatingSystems")}
              operatingSystems={stats.operatingSystems}
              osFamilies={stats.osFamilies}
            />
            <DonutCard title={t("overview.systemLanguages")} items={stats.systemLanguages} centerLabel={t("charts.total")} />
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <BuildsCard title={t("overview.builds")} description={t("overview.buildsDesc")} items={stats.buildDistribution} />
            <VersionLinesCard title={t("overview.versionTrend")} series={stats.versionSeries} valueLabel={t("overview.events")} />
          </div>
          <ActivityCard activity={stats.activity} />
        </div>
      )}
    </div>
  );
}
