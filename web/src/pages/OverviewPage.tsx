import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Ellipsis, Broom, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ActivityCard } from "../components/charts/ActivityCard";
import { BuildsCard } from "../components/charts/BuildsCard";
import { DonutCard } from "../components/charts/DonutCard";
import { TrendCard } from "../components/charts/TrendCard";
import { VersionLinesCard } from "../components/charts/VersionLinesCard";
import { CleanInvalidDialog } from "../components/CleanInvalidDialog";
import { ApplicationFilter } from "../components/Filters";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { IconButton } from "../components/ui/IconButton";
import { Menu, MenuItem } from "../components/ui/Menu";
import { Notice } from "../components/ui/Notice";
import { PageHeader } from "../components/ui/PageHeader";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { Skeleton } from "../components/ui/Skeleton";
import { StatTile } from "../components/ui/StatTile";
import { api } from "../lib/api";
import type { OverviewStats } from "../lib/apiTypes";
import { formatNumber } from "../lib/format";
import { ALL_APPLICATIONS, useApplicationScope, useDocumentTitle, useRequest } from "../lib/hooks";
import { useCurrentUser } from "../lib/useCurrentUser";
import { cn } from "../lib/utils";

type Range = "1" | "7" | "30" | "all";

const ranges: ReadonlyArray<{ value: Range; labelKey: "overview.rangeDay1" | "overview.rangeDays7" | "overview.rangeDays30" | "overview.rangeAll" }> = [
  { value: "1", labelKey: "overview.rangeDay1" },
  { value: "7", labelKey: "overview.rangeDays7" },
  { value: "30", labelKey: "overview.rangeDays30" },
  { value: "all", labelKey: "overview.rangeAll" },
];

export function OverviewPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useCurrentUser();
  // "All applications" aggregates across the installation; scoped users only see what they can reach.
  const allowAll = user?.isUnscopedAdmin !== false;
  const scope = useApplicationScope({ allowAll, explicitId: searchParams.get("applicationId") });
  const [range, setRange] = useState<Range>(() => {
    const requested = searchParams.get("range");
    return ranges.some((item) => item.value === requested) ? (requested as Range) : "7";
  });
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [cleanOpen, setCleanOpen] = useState(false);
  const { loading, error, run } = useRequest();
  useDocumentTitle(t("overview.title"));

  const applicationId = scope.applicationId;
  const all = applicationId === ALL_APPLICATIONS;

  // Keep the chosen scope and range in the URL so refresh, sharing, and browser navigation preserve them.
  useEffect(() => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        let changed = false;
        if (scope.applicationId && next.get("applicationId") !== scope.applicationId) {
          next.set("applicationId", scope.applicationId);
          changed = true;
        }
        if (range === "7") {
          if (next.has("range")) {
            next.delete("range");
            changed = true;
          }
        } else if (next.get("range") !== range) {
          next.set("range", range);
          changed = true;
        }
        return changed ? next : previous;
      },
      { replace: true },
    );
  }, [scope.applicationId, range, setSearchParams]);

  const load = useCallback(() => {
    if (!applicationId) return;
    const params = new URLSearchParams();
    if (range !== "all") params.set("days", range);
    if (!all) params.set("applicationId", applicationId);
    const query = params.toString();
    void run(() => api<OverviewStats>(`/api/v1/admin/overview${query ? `?${query}` : ""}`), setStats, t("common.error"));
  }, [applicationId, all, range, run, t]);

  useEffect(() => {
    load();
  }, [load]);

  const tiles = stats
    ? [
        { label: t("overview.totalUsers"), value: stats.totalUsers, trend: stats.growth.usersGrowthPct },
        { label: t("overview.activeUsers24h"), value: stats.activeUsers24h },
        { label: t("overview.dau"), value: stats.dau },
        { label: t("overview.mau"), value: stats.mau },
        { label: t("overview.events24h"), value: stats.events24h, trend: stats.growth.eventsGrowthPct },
        { label: t("overview.errors24h"), value: stats.errors24h },
      ]
    : [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("overview.title")}
        description={all ? t("overview.subtitleAll", { count: stats?.applications ?? 0 }) : t("overview.subtitle")}
        actions={
          <Menu trigger={<IconButton label={t("common.actions")} icon={<Ellipsis />} tooltip={false} />}>
            <MenuItem tone="danger" onSelect={() => setCleanOpen(true)}>
              <Broom />
              {t("overview.cleanInvalid")}
            </MenuItem>
          </Menu>
        }
        toolbar={
          <>
            <ApplicationFilter
              scope={scope}
              allLabel={allowAll ? t("overview.allApplications") : undefined}
              className="w-full sm:w-72"
            />
            <SegmentedControl<Range>
              label={t("overview.range")}
              value={range}
              onChange={setRange}
              options={ranges.map((item) => ({ value: item.value, label: t(item.labelKey) }))}
            />
          </>
        }
      />

      {scope.error ? (
        <Notice tone="danger">
          {scope.error}
          <div className="mt-2">
            <Button size="sm" variant="secondary" onClick={scope.reload}>
              {t("common.retry")}
            </Button>
          </div>
        </Notice>
      ) : !scope.loading && scope.applications.length === 0 ? (
        <EmptyState
          icon={<Plus />}
          title={t("overview.emptyTitle")}
          description={t("overview.emptyDescription")}
          action={
            <Link to="/applications" className="text-sm text-accent hover:underline">
              {t("overview.createApplication")}
            </Link>
          }
        />
      ) : !stats ? (
        loading || applicationId ? (
          <div aria-busy={loading} className="flex flex-col gap-4">
            {error ? (
              <Notice tone="danger">
                {error}
                <div className="mt-2">
                  <Button size="sm" variant="secondary" onClick={load}>
                    {t("common.retry")}
                  </Button>
                </div>
              </Notice>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
                  {Array.from({ length: 6 }, (_, index) => (
                    <Skeleton key={index} className="h-[104px]" />
                  ))}
                </div>
                <Skeleton className="h-80" />
                <Skeleton className="h-72" />
              </>
            )}
          </div>
        ) : (
          <Skeleton className="h-64" />
        )
      ) : (
        <div aria-busy={loading} className="flex flex-col gap-4">
          {error ? (
            <Notice tone="danger">
              {error}
              <div className="mt-2">
                <Button size="sm" variant="secondary" onClick={load}>
                  {t("common.retry")}
                </Button>
              </div>
            </Notice>
          ) : null}
          <div className={cn("flex flex-col gap-4 transition-opacity duration-200 ease-out", loading && "opacity-60")}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              {tiles.map((tile) => (
                <StatTile key={tile.label} label={tile.label} value={formatNumber(tile.value)} trend={tile.trend} />
              ))}
            </div>

            <div className="grid gap-4 xl:grid-cols-3">
              <TrendCard
                className="xl:col-span-2"
                title={t("overview.eventsTrend")}
                description={t("overview.eventsTrendDesc")}
                data={stats.trend.map((point) => ({ label: point.day, value: point.events, secondaryValue: point.users }))}
                valueLabel={t("overview.events")}
                secondaryLabel={t("overview.activeUsers")}
              />
              <DonutCard title={t("overview.appVersions")} items={stats.appVersions} centerLabel={t("charts.total")} />
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
              <BuildsCard title={t("overview.builds")} description={t("overview.buildsDesc")} items={stats.buildDistribution} />
              <VersionLinesCard title={t("overview.versionTrend")} series={stats.versionSeries} valueLabel={t("overview.events")} />
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
              <DonutCard title={t("overview.osFamilies")} items={stats.osFamilies} centerLabel={t("charts.total")} />
              <DonutCard title={t("overview.systemLanguages")} items={stats.systemLanguages} centerLabel={t("charts.total")} />
            </div>

            <ActivityCard activity={stats.activity} />
          </div>
        </div>
      )}

      <CleanInvalidDialog open={cleanOpen} onClose={() => setCleanOpen(false)} applicationId={all ? undefined : applicationId} />
    </div>
  );
}
