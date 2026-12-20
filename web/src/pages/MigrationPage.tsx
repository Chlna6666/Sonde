import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowDownToLine, ArrowUpFromLine, DatabaseZap, FileJson } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ApplicationFilter, EnvironmentFilter } from "../components/Filters";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardContent, CardFooter, CardHeader } from "../components/ui/Card";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyState } from "../components/ui/EmptyState";
import { FilePicker } from "../components/ui/FilePicker";
import { Notice } from "../components/ui/Notice";
import { PageHeader } from "../components/ui/PageHeader";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { Skeleton } from "../components/ui/Skeleton";
import { StatTile } from "../components/ui/StatTile";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/Table";
import { useToast } from "../components/ui/Toast";
import { api } from "../lib/api";
import { setCreatedAppAsPreferred } from "../lib/applicationPreferences";
import type { D1Preview, ImportRun } from "../lib/apiTypes";
import { downloadJson } from "../lib/download";
import { formatBytes, formatDateTime, formatDayRange, formatNumber } from "../lib/format";
import { ALL_APPLICATIONS, useApplicationScope, useDocumentTitle, useRequest } from "../lib/hooks";

type Tab = "d1" | "application";

/** Largest D1 export the API accepts, in bytes. */
const MAX_D1_BYTES = 900_000;

/** Shape of an application export file; only the header is read before import. */
type ApplicationExport = { application?: { name?: string; slug?: string } };

const tabs = [
  { value: "d1", labelKey: "migration.tabD1" },
  { value: "application", labelKey: "migration.tabApplication" },
] as const satisfies ReadonlyArray<{ value: Tab; labelKey: string }>;

export function MigrationPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const scope = useApplicationScope({ explicitId: params.get("applicationId") });
  const [tab, setTabState] = useState<Tab>(() => {
    const requested = params.get("tab");
    if (requested === "d1" || requested === "application") return requested;
    return params.get("applicationId") ? "application" : "d1";
  });
  const setTab = (next: Tab) => {
    setTabState(next);
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        if (next === "d1") updated.delete("tab");
        else updated.set("tab", next);
        return updated;
      },
      { replace: true },
    );
  };
  // Bumped after an import so the history below re-reads itself.
  const [historyVersion, setHistoryVersion] = useState(0);
  useDocumentTitle(t("migration.title"));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("migration.title")}
        description={t("migration.subtitle")}
        toolbar={
          <SegmentedControl<Tab>
            label={t("migration.tabs")}
            value={tab}
            onChange={setTab}
            options={tabs.map((item) => ({ value: item.value, label: t(item.labelKey) }))}
          />
        }
      />

      {scope.error ? (
        <div className="flex flex-col items-start gap-3">
          <Notice tone="danger">{scope.error}</Notice>
          <Button size="sm" variant="secondary" onClick={scope.reload}>
            {t("common.retry")}
          </Button>
        </div>
      ) : tab === "d1" ? (
        <div className="flex flex-col gap-4">
          <D1ImportCard scope={scope} onImported={() => setHistoryVersion((value) => value + 1)} />
          <ImportHistory refreshKey={historyVersion} />
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <ApplicationExportCard scope={scope} />
          <ApplicationImportCard scope={scope} />
        </div>
      )}
    </div>
  );
}

type Scope = ReturnType<typeof useApplicationScope>;

interface D1ImportCardProps {
  scope: Scope;
  onImported: () => void;
}

/** Choose a Cloudflare D1 export, read what it contains, then import it into one environment. */
function D1ImportCard({ scope, onImported }: D1ImportCardProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [sql, setSql] = useState("");
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [fileError, setFileError] = useState("");
  const [preview, setPreview] = useState<D1Preview | null>(null);
  const [environmentId, setEnvironmentId] = useState("");
  const [result, setResult] = useState<{ run: ImportRun; alreadyImported: boolean } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const { loading: previewing, error: previewError, run } = useRequest();

  const applicationId = scope.applicationId === ALL_APPLICATIONS ? "" : scope.applicationId;

  // Environments belong to the application; fall back to the only one when there is no real choice.
  useEffect(() => {
    if (scope.environments.length === 0) return;
    if (!scope.environments.some((item) => item.id === environmentId)) setEnvironmentId(scope.environments[0].id);
  }, [scope.environments, environmentId]);

  function chooseFile(chosen: File) {
    setFileError("");
    setPreview(null);
    setResult(null);
    setImportError("");
    if (chosen.size > MAX_D1_BYTES) {
      setFileError(t("migration.tooLarge", { max: formatBytes(MAX_D1_BYTES) }));
      setFile(null);
      setSql("");
      return;
    }
    setFile({ name: chosen.name, size: chosen.size });
    void chosen
      .text()
      .then((content) => {
        setSql(content);
        return run(() => api<D1Preview>("/api/v1/admin/migrations/d1/preview", { method: "POST", body: JSON.stringify({ sql: content }) }), setPreview, t("common.error"));
      })
      .catch((cause: unknown) => setFileError(cause instanceof Error ? cause.message : t("common.error")));
  }

  async function execute() {
    if (!sql || !applicationId || !environmentId) return;
    setImporting(true);
    setImportError("");
    try {
      const imported = await api<{ run: ImportRun; alreadyImported: boolean }>("/api/v1/admin/migrations/d1/execute", {
        method: "POST",
        body: JSON.stringify({ sql, applicationId, environmentId }),
      });
      setResult(imported);
      setConfirmOpen(false);
      onImported();
    } catch (cause) {
      setImportError(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setImporting(false);
    }
  }

  const ready = Boolean(preview && preview.rows > 0 && applicationId && environmentId && !previewing);
  const environmentName = scope.environments.find((item) => item.id === environmentId)?.name ?? "";

  return (
    <>
      <Card>
        <CardHeader title={t("migration.d1Title")} description={t("migration.d1Description")} />
        <CardContent className="flex flex-col gap-5 pt-4">
          <FilePicker
            label={t("migration.chooseSql")}
            hint={t("migration.fileHint", { max: formatBytes(MAX_D1_BYTES) })}
            accept=".sql,text/plain"
            file={file}
            onFile={chooseFile}
          />
          {fileError ? <Notice tone="danger">{fileError}</Notice> : null}
          {previewError ? <Notice tone="danger">{previewError}</Notice> : null}

          {previewing ? <Skeleton className="h-24" /> : null}
          {preview && !previewing ? (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                <StatTile className="py-3" label={t("migration.rows")} value={formatNumber(preview.rows)} />
                <StatTile className="py-3" label={t("migration.valid")} value={formatNumber(preview.valid)} />
                <StatTile className="py-3" label={t("migration.duplicates")} value={formatNumber(preview.duplicates)} />
                <StatTile className="py-3" label={t("migration.rejected")} value={formatNumber(preview.rejected)} />
                <StatTile
                  className="py-3"
                  label={t("migration.dateRange")}
                  value={preview.firstDay ? formatDayRange(preview.firstDay, preview.lastDay ?? preview.firstDay) : "—"}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <PreviewList title={t("migration.appVersions")} items={preview.appVersions} />
                <PreviewList title={t("migration.operatingSystems")} items={preview.operatingSystems} />
              </div>
            </div>
          ) : null}

          {result ? (
            <Notice tone={result.alreadyImported ? "warning" : "info"}>
              <span className="font-medium">
                {result.alreadyImported ? t("migration.alreadyImported") : t("migration.importDone", { count: result.run.inserted })}
              </span>
              <span className="text-secondary">
                {" "}
                {t("migration.importDetail", {
                  deduped: formatNumber(result.run.deduped),
                  rejected: formatNumber(result.run.rejected),
                })}
              </span>
            </Notice>
          ) : null}
          {importError ? <Notice tone="danger">{importError}</Notice> : null}

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-secondary">{t("applications.destination")}</span>
              <ApplicationFilter scope={scope} />
            </div>
            {scope.environments.length > 1 ? (
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-secondary">{t("common.environment")}</span>
                <EnvironmentFilter environments={scope.environments} value={environmentId} onChange={setEnvironmentId} />
              </div>
            ) : null}
          </div>
        </CardContent>
        <CardFooter>
          <span className="text-xs text-tertiary">{t("migration.importHint")}</span>
          <Button icon={<DatabaseZap />} disabled={!ready} onClick={() => setConfirmOpen(true)}>
            {t("migration.import")}
          </Button>
        </CardFooter>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void execute()}
        title={t("migration.confirmTitle", { count: preview?.valid ?? 0 })}
        message={t("migration.confirmMessage", {
          application: scope.applications.find((item) => item.id === applicationId)?.name ?? "",
          environment: environmentName,
        })}
        confirmLabel={t("migration.import")}
        tone="primary"
        loading={importing}
      />
    </>
  );
}

/** Ranked "name — count" rows for what the preview found in the file. */
function PreviewList({ title, items }: { title: string; items: Record<string, number> }) {
  const { t } = useTranslation();
  const entries = Object.entries(items)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  return (
    <div className="min-w-0">
      <h3 className="text-xs font-medium text-secondary">{title}</h3>
      {entries.length === 0 ? (
        <p className="mt-2 text-sm text-tertiary">{t("migration.nothingFound")}</p>
      ) : (
        <ul className="mt-2 flex flex-col divide-y divide-separator">
          {entries.map(([name, count]) => (
            <li key={name} className="flex items-center justify-between gap-4 py-1.5 text-sm">
              <span className="truncate">{name}</span>
              <span className="shrink-0 text-secondary tabular-nums">{formatNumber(count)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Every D1 import this server has run, newest first. */
function ImportHistory({ refreshKey }: { refreshKey: number }) {
  const { t } = useTranslation();
  const [runs, setRuns] = useState<ImportRun[]>([]);
  const { loading, error, run } = useRequest();

  const load = useCallback(() => {
    void run(() => api<ImportRun[]>("/api/v1/admin/migrations/runs"), setRuns, t("common.error"));
  }, [run, t]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  return (
    <Card>
      <CardHeader title={t("migration.historyTitle")} description={t("migration.historyDescription")} />
      {error ? (
        <CardContent className="pt-4">
          <Notice tone="danger">{error}</Notice>
        </CardContent>
      ) : loading && runs.length === 0 ? (
        <Skeleton className="m-5 h-24" />
      ) : runs.length === 0 ? (
        <EmptyState icon={<DatabaseZap />} title={t("migration.noRuns")} className="py-8" />
      ) : (
        <div className="pb-3 pt-2">
          <ul className="-mx-5 divide-y divide-separator md:hidden">
            {runs.map((item) => (
              <li key={item.id} className="flex flex-col gap-1.5 px-5 py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-secondary tabular-nums">{formatDateTime(item.createdAt)}</span>
                  <Badge size="sm" variant={item.status === "completed" ? "success" : "warning"} dot>
                    {item.status === "completed" ? t("migration.statusCompleted") : item.status}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-secondary tabular-nums">
                  <span>{item.environmentId}</span>
                  <span>
                    {t("migration.inserted")}: {formatNumber(item.inserted)}
                  </span>
                  <span className="text-tertiary">
                    {t("migration.deduped")}: {formatNumber(item.deduped)} · {t("migration.rejected")}:{" "}
                    {formatNumber(item.rejected)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden md:block">
          <Table bare>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">{t("migration.runAt")}</TableHead>
                <TableHead className="hidden sm:table-cell">{t("common.environment")}</TableHead>
                <TableHead>{t("applications.status")}</TableHead>
                <TableHead>{t("migration.inserted")}</TableHead>
                <TableHead className="hidden md:table-cell">{t("migration.deduped")}</TableHead>
                <TableHead className="hidden md:table-cell">{t("migration.rejected")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {runs.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="whitespace-nowrap text-secondary tabular-nums">{formatDateTime(item.createdAt)}</TableCell>
                  <TableCell className="hidden text-secondary sm:table-cell">{item.environmentId}</TableCell>
                  <TableCell>
                    <Badge size="sm" variant={item.status === "completed" ? "success" : "warning"} dot>
                      {item.status === "completed" ? t("migration.statusCompleted") : item.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="tabular-nums">{formatNumber(item.inserted)}</TableCell>
                  <TableCell className="hidden tabular-nums text-secondary md:table-cell">{formatNumber(item.deduped)}</TableCell>
                  <TableCell className="hidden tabular-nums text-secondary md:table-cell">{formatNumber(item.rejected)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
        </div>
      )}
    </Card>
  );
}

interface ApplicationTransferProps {
  scope: Scope;
}

function ApplicationExportCard({ scope }: ApplicationTransferProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [exporting, setExporting] = useState(false);
  const [exportId, setExportId] = useState("");

  const application = scope.applications.find((item) => item.id === exportId);

  async function exportApplication() {
    if (!application) return;
    setExporting(true);
    try {
      const data = await api<unknown>(`/api/v1/admin/applications/${encodeURIComponent(application.id)}/export`);
      downloadJson(data, `${application.slug}-export.sonde.json`);
    } catch (cause) {
      toast.error(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setExporting(false);
    }
  }

  // Default to the application the rest of the console is scoped to.
  useEffect(() => {
    if (!exportId && scope.applicationId !== ALL_APPLICATIONS) setExportId(scope.applicationId);
  }, [exportId, scope.applicationId]);

  return (
    <Card>
      <CardHeader title={t("migration.exportTitle")} description={t("migration.exportDescription")} />
      <CardContent className="pt-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-secondary">{t("common.application")}</span>
          <ApplicationFilter scope={{ ...scope, applicationId: exportId, selectApplication: setExportId }} />
        </div>
      </CardContent>
      <CardFooter>
        <span className="text-xs text-tertiary">{t("migration.exportHint")}</span>
        <Button icon={<ArrowDownToLine />} onClick={() => void exportApplication()} loading={exporting} disabled={!application}>
          {t("migration.export")}
        </Button>
      </CardFooter>
    </Card>
  );
}

function ApplicationImportCard({ scope }: ApplicationTransferProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [content, setContent] = useState<ApplicationExport | null>(null);
  const [error, setError] = useState("");
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState<{ id: string; name: string } | null>(null);

  function chooseFile(chosen: File) {
    setError("");
    setImported(null);
    setContent(null);
    setFile({ name: chosen.name, size: chosen.size });
    void chosen
      .text()
      .then((text) => {
        const parsed = JSON.parse(text) as ApplicationExport;
        if (!parsed || typeof parsed !== "object" || !parsed.application?.name) {
          throw new Error(t("migration.invalidAppFile"));
        }
        setContent(parsed);
      })
      .catch((cause: unknown) => {
        setFile(null);
        setError(cause instanceof Error && cause.message ? cause.message : t("migration.invalidAppFile"));
      });
  }

  async function execute() {
    if (!content) return;
    setImporting(true);
    setError("");
    try {
      const result = await api<{ applicationId: string }>("/api/v1/admin/applications/import", {
        method: "POST",
        body: JSON.stringify(content),
      });
      setCreatedAppAsPreferred(scope.user, result.applicationId);
      setImported({ id: result.applicationId, name: content.application?.name ?? "" });
      setFile(null);
      setContent(null);
      scope.reload();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setImporting(false);
    }
  }

  return (
    <Card>
      <CardHeader title={t("migration.importAppTitle")} description={t("migration.importAppDescription")} />
      <CardContent className="flex flex-col gap-4 pt-4">
        <FilePicker
          label={t("migration.chooseAppFile")}
          hint={t("migration.appFileHint")}
          accept=".json,application/json"
          file={file}
          onFile={chooseFile}
        />
        {content?.application ? (
          <div className="flex items-center gap-3 rounded-lg bg-fill px-4 py-3">
            <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-card text-secondary">
              <FileJson className="size-[18px]" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-label">{content.application.name}</div>
              <div className="truncate font-mono text-xs text-secondary">{content.application.slug ?? ""}</div>
            </div>
          </div>
        ) : null}
        {error ? <Notice tone="danger">{error}</Notice> : null}
        {imported ? (
          <Notice tone="info">
            {t("migration.appImported", { name: imported.name })}{" "}
            <Link to={`/applications/${imported.id}`} className="font-medium text-accent hover:underline">
              {t("migration.openApplication")}
            </Link>
          </Notice>
        ) : null}
      </CardContent>
      <CardFooter>
        <span className="text-xs text-tertiary">{t("migration.appImportHint")}</span>
        <Button icon={<ArrowUpFromLine />} onClick={() => void execute()} loading={importing} disabled={!content}>
          {t("migration.import")}
        </Button>
      </CardFooter>
    </Card>
  );
}
