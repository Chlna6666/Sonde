import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ApplicationFilter, EnvironmentFilter, SearchField } from "../components/Filters";
import { PlatformIcon } from "../components/PlatformIcon";
import { Badge, type BadgeVariant } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { CopyButton } from "../components/ui/CopyButton";
import { EmptyState } from "../components/ui/EmptyState";
import { Notice } from "../components/ui/Notice";
import { PageHeader } from "../components/ui/PageHeader";
import { Select } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { StatTile } from "../components/ui/StatTile";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/Table";
import { Pagination } from "../components/ui/Pagination";
import { api } from "../lib/api";
import type { Device, DevicePage, DeviceStatus, RiskLevel } from "../lib/apiTypes";
import { formatCompact, formatNumber, formatRelativeTime, formatDateTime } from "../lib/format";
import { ALL_APPLICATIONS, useApplicationScope, useDebouncedValue, useDocumentTitle, useRequest } from "../lib/hooks";
import { cn } from "../lib/utils";

const PAGE_SIZE = 50;

const statuses: ReadonlyArray<{ value: DeviceStatus; labelKey: "devices.statusActive" | "devices.statusRecent" | "devices.statusOffline" }> = [
  { value: "active", labelKey: "devices.statusActive" },
  { value: "recent", labelKey: "devices.statusRecent" },
  { value: "offline", labelKey: "devices.statusOffline" },
];

const riskLevels: ReadonlyArray<{ value: RiskLevel; labelKey: "devices.riskLow" | "devices.riskMedium" | "devices.riskHigh" | "devices.riskCritical" }> = [
  { value: "low", labelKey: "devices.riskLow" },
  { value: "medium", labelKey: "devices.riskMedium" },
  { value: "high", labelKey: "devices.riskHigh" },
  { value: "critical", labelKey: "devices.riskCritical" },
];

/** Server-side risk levels; the badge tone follows severity, not decoration. */
const riskTone: Record<RiskLevel, BadgeVariant> = { low: "success", medium: "warning", high: "danger", critical: "danger" };

/** Reasons the device-state job records, in the server's own spelling. */
const anomalyKeys = [
  "large_batch",
  "late_telemetry",
  "clock_ahead",
  "rapid_session_change",
  "rapid_app_version_change",
  "os_changed",
  "rapid_os_change",
] as const;

export function DevicesPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const scope = useApplicationScope("sonde_devices_app", { explicitId: params.get("applicationId") ?? params.get("app") });
  const [search, setSearch] = useState(() => params.get("search") ?? params.get("text") ?? params.get("deviceId") ?? "");
  const debouncedSearch = useDebouncedValue(search.trim());
  const [environmentId, setEnvironmentId] = useState(params.get("environmentId") ?? "");
  const [status, setStatus] = useState<string>(params.get("status") ?? "");
  const [risk, setRisk] = useState<string>(params.get("risk") ?? "");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<DevicePage | null>(null);
  const { loading, error, run } = useRequest();
  useDocumentTitle(t("devices.title"));

  // Any change of scope or filter starts again from the first page.
  useEffect(() => {
    setPage(1);
  }, [scope.applicationId, environmentId, status, risk, debouncedSearch]);

  // The application stays in the URL so a filtered view can be shared and revisited.
  useEffect(() => {
    const current = params.get("applicationId") ?? params.get("app") ?? "";
    if (!scope.applicationId || scope.applicationId === ALL_APPLICATIONS || current === scope.applicationId) return;
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete("app");
        next.set("applicationId", scope.applicationId);
        return next;
      },
      { replace: true },
    );
  }, [scope.applicationId, params, setParams]);

  const applicationId = scope.applicationId;

  const load = useCallback(() => {
    if (!applicationId || applicationId === ALL_APPLICATIONS) return;
    const query = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
    if (environmentId) query.set("environmentId", environmentId);
    if (status) query.set("status", status);
    if (risk) query.set("risk", risk);
    if (debouncedSearch) query.set("search", debouncedSearch);
    void run(
      () => api<DevicePage>(`/api/v1/admin/applications/${encodeURIComponent(applicationId)}/devices?${query}`),
      setData,
      t("common.error"),
    );
  }, [applicationId, environmentId, status, risk, debouncedSearch, page, run, t]);

  useEffect(() => {
    load();
  }, [load]);

  const anomalyLabels: Record<string, string> = Object.fromEntries(
    anomalyKeys.map((key) => [key, t(`devices.anomaly.${key}`)]),
  );
  const statusLabels: Record<string, string> = Object.fromEntries(
    statuses.map((item) => [item.value, t(item.labelKey)]),
  );

  const summary = data?.summary;
  const tiles = summary
    ? [
        { label: t("devices.summaryTotal"), value: summary.total },
        { label: t("devices.statusActive"), value: summary.active },
        { label: t("devices.statusRecent"), value: summary.recent },
        { label: t("devices.statusOffline"), value: summary.offline },
        { label: t("devices.summaryHighRisk"), value: summary.highRisk },
        { label: t("devices.riskCritical"), value: summary.critical },
      ]
    : [];

  const explorerLink = (device: Device) => {
    const query = new URLSearchParams({ applicationId: String(applicationId), search: device.id });
    if (device.environmentId) query.set("environmentId", device.environmentId);
    return `/explorer?${query}`;
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("devices.title")}
        description={t("devices.subtitle")}
        toolbar={
          <>
            <ApplicationFilter scope={scope} className="w-full sm:w-64" />
            <EnvironmentFilter environments={scope.environments} value={environmentId} onChange={setEnvironmentId} className="w-full sm:w-48" />
            <Select<string>
              label={t("devices.status")}
              value={status}
              onChange={setStatus}
              placeholder={t("devices.anyStatus")}
              options={statuses.map((item) => ({ value: item.value, label: t(item.labelKey) }))}
              className="w-[calc(50%-4px)] sm:w-40"
            />
            <Select<string>
              label={t("devices.risk")}
              value={risk}
              onChange={setRisk}
              placeholder={t("devices.anyRisk")}
              options={riskLevels.map((item) => ({ value: item.value, label: t(item.labelKey) }))}
              className="w-[calc(50%-4px)] sm:w-40"
            />
            <SearchField value={search} onChange={setSearch} placeholder={t("devices.searchPlaceholder")} className="w-full sm:ml-auto sm:w-72" />
          </>
        }
      />

      {scope.error ? (
        <div className="flex flex-col items-start gap-3">
          <Notice tone="danger">{scope.error}</Notice>
          <Button size="sm" variant="secondary" onClick={scope.reload}>
            {t("common.retry")}
          </Button>
        </div>
      ) : !applicationId || applicationId === ALL_APPLICATIONS ? (
        <Skeleton className="h-96" />
      ) : (
        <div aria-busy={loading} className="flex flex-col gap-4">
          {error ? (
            <div className="flex flex-col items-start gap-3">
              <Notice tone="danger">{error}</Notice>
              <Button size="sm" variant="secondary" onClick={load}>
                {t("common.retry")}
              </Button>
            </div>
          ) : null}

          {summary ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              {tiles.map((tile) => (
                <StatTile key={tile.label} label={tile.label} value={formatCompact(tile.value)} />
              ))}
            </div>
          ) : !data ? (
            <Skeleton className="h-[104px]" />
          ) : null}

          {!data ? (
            <Skeleton className="h-96" />
          ) : data.items.length === 0 ? (
            <EmptyState
              icon={<SearchX />}
              title={t("devices.empty")}
              description={t("devices.emptyDescription")}
            />
          ) : (
            <div className={cn("flex flex-col gap-4 transition-opacity duration-200 ease-out", loading && "opacity-60")}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("devices.device")}</TableHead>
                    <TableHead>{t("devices.status")}</TableHead>
                    <TableHead>{t("devices.risk")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("devices.version")}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t("devices.records")}</TableHead>
                    <TableHead className="hidden xl:table-cell">{t("devices.anomalies")}</TableHead>
                    <TableHead>{t("devices.lastSeen")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((device) => {
                    const riskLabel = riskLevels.find((item) => item.value === device.riskLevel);
                    return (
                      <TableRow key={device.id}>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Link
                              to={explorerLink(device)}
                              className="max-w-[8rem] truncate font-mono text-xs text-accent hover:underline sm:max-w-[14rem]"
                              title={device.id}
                            >
                              {device.id}
                            </Link>
                            <CopyButton size="sm" value={device.id} />
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge size="sm" variant={device.status === "active" ? "success" : "neutral"} dot>
                            {statusLabels[device.status] ?? device.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {/* On phones only the score is shown; its tone carries the level without adding width. */}
                            <span
                              className={cn(
                                "w-6 text-xs font-semibold tabular-nums",
                                device.riskLevel === "critical" || device.riskLevel === "high"
                                  ? "text-danger"
                                  : device.riskLevel === "medium"
                                    ? "text-warning"
                                    : "text-label",
                              )}
                              title={riskLabel ? t(riskLabel.labelKey) : undefined}
                            >
                              {device.riskScore}
                            </span>
                            {riskLabel ? (
                              <Badge size="sm" variant={riskTone[device.riskLevel]} className="hidden sm:inline-flex">
                                {t(riskLabel.labelKey)}
                              </Badge>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <div className="flex items-center gap-1.5 text-secondary">
                            {device.os ? <PlatformIcon platform={device.os} size={13} className="shrink-0" /> : null}
                            <span className="max-w-[11rem] truncate">{device.appVersion || "—"}</span>
                          </div>
                          <div className="max-w-[11rem] truncate text-xs text-tertiary">
                            {[device.os, device.architecture, device.systemLanguage].filter(Boolean).join(" · ") || "—"}
                          </div>
                        </TableCell>
                        <TableCell className="hidden text-xs text-secondary tabular-nums lg:table-cell">
                          <span className="whitespace-nowrap">
                            {t("devices.recordCounts", {
                              events: formatCompact(device.eventItems),
                              metrics: formatCompact(device.metricItems),
                            })}
                          </span>
                          <div className="whitespace-nowrap text-tertiary">
                            {t("devices.logCount", { count: device.logItems })}
                            {device.errorItems > 0 ? (
                              <span className="text-danger"> · {t("devices.errorCount", { count: device.errorItems })}</span>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell className="hidden xl:table-cell" title={device.anomalyReasons.map((reason) => anomalyLabels[reason] ?? reason).join(", ")}>
                          {device.anomalyReasons.length === 0 ? (
                            <span className="text-tertiary">—</span>
                          ) : (
                            <div className="flex max-w-[16rem] flex-wrap gap-1">
                              {device.anomalyReasons.slice(0, 2).map((reason, index) => (
                                // One reason keeps the row single-line; the second needs the wider 2xl layout.
                                <Badge
                                  key={reason}
                                  size="sm"
                                  variant={device.riskLevel === "critical" || device.riskLevel === "high" ? "danger" : "warning"}
                                  className={index === 1 ? "hidden 2xl:inline-flex" : undefined}
                                >
                                  {anomalyLabels[reason] ?? reason}
                                </Badge>
                              ))}
                              {device.anomalyReasons.length > 1 ? <Badge size="sm" className="2xl:hidden">+{device.anomalyReasons.length - 1}</Badge> : null}
                              {device.anomalyReasons.length > 2 ? (
                                <Badge size="sm" className="hidden 2xl:inline-flex">
                                  +{device.anomalyReasons.length - 2}
                                </Badge>
                              ) : null}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-secondary tabular-nums" title={formatDateTime(device.lastSeenAt)}>
                          {formatRelativeTime(device.lastSeenAt)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <Pagination
                page={data.page}
                hasPrevious={data.page > 1}
                hasNext={data.hasMore}
                onPrevious={() => setPage((current) => Math.max(1, current - 1))}
                onNext={() => setPage((current) => current + 1)}
                summary={t("devices.pageSummary", { total: data.total, count: data.total })}
                loading={loading}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
