import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ExternalLink, Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DonutCard } from "../components/charts/DonutCard";
import { OperatingSystemsCard } from "../components/charts/OperatingSystemsCard";
import { TrendCard } from "../components/charts/TrendCard";
import { Brand } from "../components/shell/Brand";
import { Badge } from "../components/ui/Badge";
import { buttonVariants } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { Spinner } from "../components/ui/Spinner";
import { StatTile } from "../components/ui/StatTile";
import { AppIcon } from "../components/ui/Identity";
import { api } from "../lib/api";
import type { PublicApplication } from "../lib/apiTypes";
import { formatNumber } from "../lib/format";
import { useDocumentTitle, useRequest } from "../lib/hooks";
import { safeHttpUrl } from "../lib/url";

type Range = "7" | "30" | "90";

const ranges = [
  { value: "7", labelKey: "overview.rangeDays7" },
  { value: "30", labelKey: "overview.rangeDays30" },
  { value: "90", labelKey: "applications.rangeDays90" },
] as const;

/** The public face of one application: what it is, how it is used, on what systems. */
export function PublicAppPage() {
  const { t } = useTranslation();
  const { slug = "" } = useParams();
  const [range, setRange] = useState<Range>("30");
  const [app, setApp] = useState<PublicApplication | null>(null);
  const { loading, error, run } = useRequest();
  useDocumentTitle(app?.name ?? "Sonde");

  useEffect(() => {
    setApp(null);
  }, [slug]);

  const load = useCallback(() => {
    if (!slug) return;
    void run(
      () => api<PublicApplication>(`/api/v1/public/applications/${encodeURIComponent(slug)}?days=${range}`),
      setApp,
      t("common.error"),
    );
  }, [slug, range, run, t]);

  useEffect(() => {
    load();
  }, [load]);

  const links = app
    ? [
        { label: t("applications.githubUrl"), url: safeHttpUrl(app.githubUrl) },
        { label: t("applications.websiteUrl"), url: safeHttpUrl(app.websiteUrl) },
      ].filter((link) => link.url !== null)
    : [];

  if (!app) {
    return (
      <div className="flex min-h-dvh flex-col bg-window">
        <PublicHeader />
        <main className="flex flex-1 flex-col items-center justify-center px-4 py-16">
          {loading ? (
            <div aria-busy className="flex items-center gap-3 text-sm text-secondary">
              <Spinner />
              {t("common.loading")}
            </div>
          ) : (
            <EmptyState
              icon={<Lock />}
              title={t("public.notFound")}
              description={t("public.notFoundDescription")}
              action={
                <Link to="/" className={buttonVariants({ variant: "secondary" })}>
                  {t("public.signIn")}
                </Link>
              }
            />
          )}
        </main>
      </div>
    );
  }

  const stats = app.stats;
  const tiles = [
    { label: t("applications.totalEvents"), value: stats.overview.totalEvents, trend: stats.growth.eventsGrowthPct },
    { label: t("applications.activeUsers"), value: stats.overview.activeUsers, trend: stats.growth.usersGrowthPct },
    { label: t("applications.totalErrors"), value: stats.overview.totalErrors },
    { label: t("applications.avgDailyEvents"), value: stats.overview.avgDailyEvents },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-window">
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 pb-16 pt-8 sm:px-6">
        <header className="flex flex-col gap-6 sm:flex-row sm:items-start">
          <AppIcon name={app.name} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-[-0.015em] text-label sm:text-3xl">{app.name}</h1>
              {app.customHeader ? <Badge>{app.customHeader}</Badge> : null}
            </div>
            <div className="mt-1 font-mono text-xs text-tertiary">{app.slug}</div>
            {app.description ? <p className="mt-3 max-w-2xl text-base leading-relaxed text-secondary">{app.description}</p> : null}
            {links.length > 0 ? (
              <ul className="mt-4 flex flex-wrap gap-2">
                {links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.url ?? undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-fill px-3 text-xs font-medium text-label transition-colors duration-150 ease-out hover:bg-fill-hover [&_svg]:size-4 [&_svg]:text-secondary"
                    >
                      {link.label}
                      <ExternalLink aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <SegmentedControl<Range>
            label={t("overview.range")}
            value={range}
            onChange={setRange}
            options={ranges.map((item) => ({ value: item.value, label: t(item.labelKey) }))}
          />
        </header>

        <div aria-busy={loading} className={loading ? "flex flex-col gap-8 transition-opacity duration-200 ease-out opacity-60" : "flex flex-col gap-8"}>
          {error ? (
            <div className="text-sm text-danger">
              {error}
              <button type="button" className="ml-3 text-accent hover:underline" onClick={load}>
                {t("common.retry")}
              </button>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
            height={280}
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <OperatingSystemsCard
              title={t("applications.operatingSystems")}
              operatingSystems={stats.operatingSystems}
              osFamilies={stats.osFamilies}
              height={320}
            />
            <DonutCard title={t("overview.appVersions")} items={stats.appVersions} centerLabel={t("charts.total")} height={320} />
          </div>
        </div>
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-5 text-xs text-tertiary sm:px-6">
          <Brand />
          <span>
            {t("public.poweredBy")} · {new Date().getFullYear()}
          </span>
        </div>
      </footer>
    </div>
  );
}

function PublicHeader() {
  const { t } = useTranslation();
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-sidebar px-4 sm:px-6">
      <Brand />
      <Link to="/" className="text-sm text-accent hover:underline">
        {t("public.signIn")}
      </Link>
    </header>
  );
}
