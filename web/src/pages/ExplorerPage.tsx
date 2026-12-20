import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Ellipsis, MonitorSmartphone, SearchX, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ApplicationFilter, EnvironmentFilter, SearchField } from "../components/Filters";
import { Badge, type BadgeVariant } from "../components/ui/Badge";
import { Button, buttonVariants } from "../components/ui/Button";
import { Checkbox } from "../components/ui/Checkbox";
import { CodeBlock } from "../components/ui/CodeBlock";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { Dialog } from "../components/ui/Dialog";
import { EmptyState } from "../components/ui/EmptyState";
import { IconButton } from "../components/ui/IconButton";
import { Notice } from "../components/ui/Notice";
import { PageHeader } from "../components/ui/PageHeader";
import { Pagination } from "../components/ui/Pagination";
import { Menu, MenuItem } from "../components/ui/Menu";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { Select } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/Table";
import { useToast } from "../components/ui/Toast";
import { api } from "../lib/api";
import type { ExplorerKind, ExplorerPage as ExplorerPageData, ExplorerRecord } from "../lib/apiTypes";
import { formatDateTime, formatNumber, formatTime } from "../lib/format";
import { ALL_APPLICATIONS, useApplicationScope, useDebouncedValue, useDocumentTitle, useRequest } from "../lib/hooks";
import { cn } from "../lib/utils";

const PAGE_SIZE = 50;

const kinds = [
  { value: "events", labelKey: "explorer.kindEvents" },
  { value: "metrics", labelKey: "explorer.kindMetrics" },
  { value: "logs", labelKey: "explorer.kindLogs" },
] as const satisfies ReadonlyArray<{ value: ExplorerKind; labelKey: string }>;

const levels = ["error", "warn", "info", "debug", "trace"] as const;

interface Column {
  key: string;
  label: string;
  render: (record: ExplorerRecord) => ReactNode;
  className?: string;
}

function text(value: unknown): string {
  return value === null || value === undefined || value === "" ? "—" : String(value);
}

/** Flat attributes as "key=value" pairs; nested values are shown as JSON. */
function attributesSummary(record: ExplorerRecord): string {
  const attributes = record.attributes;
  if (!attributes || typeof attributes !== "object") return "";
  return Object.entries(attributes as Record<string, unknown>)
    .map(([key, value]) => `${key}=${typeof value === "object" ? JSON.stringify(value) : String(value)}`)
    .join("  ");
}

function metricValue(value: unknown): string {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed.toLocaleString(undefined, { maximumFractionDigits: 4 }) : text(value);
}

export interface ExplorerPageProps {
  /** Fixes the record kind; the route `/logs` uses it. Without it the kind is chosen in the page. */
  initialKind?: Extract<ExplorerKind, "logs">;
}

export function ExplorerPage({ initialKind }: ExplorerPageProps = {}) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const scope = useApplicationScope({ explicitId: params.get("applicationId") ?? params.get("app") });
  const requestedKind = params.get("kind");
  const [kind, setKind] = useState<ExplorerKind>(
    initialKind ?? (kinds.some((item) => item.value === requestedKind) ? (requestedKind as ExplorerKind) : "events"),
  );
  const [textFilter, setTextFilter] = useState(() => params.get("text") ?? params.get("search") ?? params.get("q") ?? "");
  const debouncedText = useDebouncedValue(textFilter.trim());
  const [environmentId, setEnvironmentId] = useState(params.get("environmentId") ?? "");
  const [level, setLevel] = useState(() => {
    const requested = params.get("level");
    return levels.some((item) => item === requested) ? (requested as string) : "";
  });
  const [page, setPage] = useState(() => Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1));
  const [data, setData] = useState<ExplorerPageData | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [inspecting, setInspecting] = useState<ExplorerRecord | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [mutateError, setMutateError] = useState("");
  const { loading, error, run } = useRequest();
  const toast = useToast();
  useDocumentTitle(t(kinds.find((item) => item.value === kind)?.labelKey ?? "explorer.title"));

  const filterKey = `${scope.applicationId}|${environmentId}|${kind}|${level}|${debouncedText}`;
  const previousFilterKey = useRef(filterKey);
  useEffect(() => {
    if (previousFilterKey.current === filterKey) return;
    previousFilterKey.current = filterKey;
    setPage(1);
  }, [filterKey]);

  useEffect(() => {
    if (!environmentId || scope.environments.length === 0) return;
    if (!scope.environments.some((environment) => environment.id === environmentId)) setEnvironmentId("");
  }, [environmentId, scope.environments]);

  // Reflect the slice and filters in the URL so refresh and shared links keep the same query.
  useEffect(() => {
    if (!scope.applicationId || scope.applicationId === ALL_APPLICATIONS) return;
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        const before = next.toString();
        next.delete("search");
        next.delete("q");
        next.delete("app");
        next.set("applicationId", scope.applicationId);
        next.set("kind", kind);
        const setOrDelete = (key: string, value: string | null) => {
          if (value) next.set(key, value);
          else next.delete(key);
        };
        setOrDelete("environmentId", environmentId || null);
        setOrDelete("text", debouncedText || null);
        setOrDelete("level", kind === "logs" ? level || null : null);
        setOrDelete("page", page > 1 ? String(page) : null);
        return next.toString() === before ? previous : next;
      },
      { replace: true },
    );
  }, [scope.applicationId, environmentId, kind, debouncedText, level, page, setParams]);

  const applicationId = scope.applicationId;
  const scoped = Boolean(applicationId) && applicationId !== ALL_APPLICATIONS;

  const load = useCallback(() => {
    if (!scoped) return;
    const query = new URLSearchParams({ applicationId: String(applicationId), page: String(page), pageSize: String(PAGE_SIZE) });
    if (environmentId) query.set("environmentId", environmentId);
    if (debouncedText) query.set("text", debouncedText);
    if (kind === "logs" && level) query.set("level", level);
    void run(
      () => api<ExplorerPageData>(`/api/v1/admin/explorer/${kind}?${query}`),
      (result) => {
        setData(result);
        setSelected(new Set());
      },
      t("common.error"),
    );
  }, [scoped, applicationId, environmentId, debouncedText, kind, level, page, run, t]);

  useEffect(() => {
    load();
  }, [load]);

  const columns = useMemo<Column[]>(() => {
    const time: Column = {
      key: "timestamp",
      label: t("explorer.time"),
      render: (record) => (
        <span className="whitespace-nowrap tabular-nums" title={formatDateTime(record.timestamp)}>
          {formatTime(record.timestamp)}
        </span>
      ),
    };
    const body: Column[] =
      kind === "logs"
        ? [
            {
              key: "level",
              label: t("explorer.level"),
              render: (record) => {
                const value = String(record.level ?? "").toLowerCase();
                const tone: BadgeVariant = value === "error" ? "danger" : value === "warn" || value === "warning" ? "warning" : "neutral";
                return (
                  <Badge size="sm" variant={tone}>
                    {text(record.level)}
                  </Badge>
                );
              },
            },
            {
              key: "message",
              label: t("explorer.message"),
              render: (record) => <span className="block max-w-[28rem] truncate">{text(record.message)}</span>,
            },
            { key: "logger", label: t("explorer.logger"), render: (record) => text(record.logger), className: "hidden md:table-cell" },
            { key: "traceId", label: t("explorer.traceId"), render: (record) => <span className="font-mono text-xs">{text(record.traceId)}</span>, className: "hidden xl:table-cell" },
          ]
        : kind === "metrics"
          ? [
              { key: "name", label: t("explorer.name"), render: (record) => <span className="font-medium">{text(record.name)}</span> },
              {
                key: "metricType",
                label: t("explorer.metricType"),
                render: (record) => (
                  <Badge size="sm" variant="neutral">
                    {text(record.metricType)}
                  </Badge>
                ),
                className: "hidden sm:table-cell",
              },
              {
                key: "value",
                label: t("explorer.value"),
                render: (record) => (
                  <span className="font-semibold tabular-nums">
                    {metricValue(record.value)}
                    {record.unit ? <span className="ml-1 text-xs font-normal text-secondary">{text(record.unit)}</span> : null}
                  </span>
                ),
              },
            ]
          : [
              { key: "name", label: t("explorer.event"), render: (record) => <span className="font-medium">{text(record.name)}</span> },
              { key: "appVersion", label: t("explorer.appVersion"), render: (record) => text(record.appVersion), className: "hidden sm:table-cell" },
              { key: "os", label: t("explorer.os"), render: (record) => text(record.os), className: "hidden lg:table-cell" },
              {
                key: "anonymousId",
                label: t("explorer.device"),
                render: (record) => <span className="font-mono text-xs">{text(record.anonymousId)}</span>,
                className: "hidden xl:table-cell",
              },
            ];
    const attributes: Column = {
      key: "attributes",
      label: t("explorer.attributes"),
      render: (record) => {
        const summary = attributesSummary(record);
        return (
          <span className="block max-w-[18rem] truncate text-secondary" title={summary}>
            {summary || "—"}
          </span>
        );
      },
      className: "hidden xl:table-cell",
    };
    return [time, ...body, attributes];
  }, [kind, t]);

  const items = data?.items ?? [];
  const allSelected = items.length > 0 && items.every((item) => selected.has(item.id));
  const someSelected = items.some((item) => selected.has(item.id));

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function togglePage() {
    setSelected(allSelected ? new Set() : new Set(items.map((item) => item.id)));
  }

  async function mutate(path: string, body: Record<string, unknown>, successKey: "explorer.deletedCount" | "explorer.resetDone") {
    if (!scoped) return;
    setMutating(true);
    setMutateError("");
    try {
      const result = await api<{ deleted: number }>(`/api/v1/admin/explorer/${kind}/${path}`, {
        method: "POST",
        body: JSON.stringify({ applicationId, ...(environmentId ? { environmentId } : {}), ...body }),
      });
      toast.success(t(successKey, { count: result.deleted }));
      setDeleteOpen(false);
      setResetOpen(false);
      load();
    } catch (cause) {
      setMutateError(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setMutating(false);
    }
  }

  const kindLabel = kinds.find((item) => item.value === kind)?.labelKey;
  const scopeDescription = t("explorer.resetScope", {
    kind: kindLabel ? t(kindLabel) : kind,
    application: scope.applications.find((item) => item.id === applicationId)?.name ?? "",
    environment: environmentId ? (scope.environments.find((item) => item.id === environmentId)?.name ?? "") : t("common.allEnvironments"),
  });
  const inspectDeviceId = inspecting ? text(inspecting.anonymousId) : "";
  const deviceLink = inspectDeviceId && inspectDeviceId !== "—" && scoped ? `/devices?applicationId=${encodeURIComponent(applicationId)}&search=${encodeURIComponent(inspectDeviceId)}` : "";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("explorer.title")}
        description={t("explorer.subtitle")}
        actions={
          <Menu trigger={<IconButton label={t("common.actions")} icon={<Ellipsis />} disabled={!scoped} />}>
            <MenuItem tone="danger" onSelect={() => setResetOpen(true)}>
              <Trash2 />
              {t("explorer.deleteAll")}
            </MenuItem>
          </Menu>
        }
        toolbar={
          <>
            <SegmentedControl<ExplorerKind>
              label={t("explorer.kind")}
              value={kind}
              onChange={setKind}
              options={kinds.map((item) => ({ value: item.value, label: t(item.labelKey) }))}
            />
            <ApplicationFilter scope={scope} className={cn("sm:w-60", scope.environments.length > 1 ? "w-[calc(50%-4px)]" : "w-full")} />
            <EnvironmentFilter environments={scope.environments} value={environmentId} onChange={setEnvironmentId} className="w-[calc(50%-4px)] sm:w-44" />
            {kind === "logs" ? (
              <Select<string>
                label={t("explorer.level")}
                value={level}
                onChange={setLevel}
                placeholder={t("explorer.anyLevel")}
                options={levels.map((item) => ({ value: item, label: item }))}
                className="w-full sm:w-36"
              />
            ) : null}
            <SearchField value={textFilter} onChange={setTextFilter} placeholder={t("explorer.searchPlaceholder")} className="w-full sm:ml-auto sm:w-72" />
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
      ) : !scoped ? (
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

          {selected.size > 0 ? (
            <div role="region" aria-label={t("explorer.selection")} className="sticky top-2 z-20 flex items-center justify-between gap-3 rounded-lg bg-accent-subtle px-4 py-2 shadow-thumb">
              <span className="text-sm font-medium text-label tabular-nums">{t("explorer.selectedCount", { count: selected.size })}</span>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="plain" onClick={() => setSelected(new Set())}>
                  {t("common.clearSelection")}
                </Button>
                <Button size="sm" variant="danger" icon={<Trash2 />} onClick={() => setDeleteOpen(true)}>
                  {t("common.delete")}
                </Button>
              </div>
            </div>
          ) : null}

          {!data ? (
            <Skeleton className="h-96" />
          ) : items.length === 0 ? (
            <EmptyState icon={<SearchX />} title={t("explorer.empty")} description={t("explorer.emptyDescription")} />
          ) : (
            <div className={cn("flex flex-col gap-4 transition-opacity duration-200 ease-out", loading && "opacity-60")}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10 pl-4">
                      <Checkbox
                        label={t("explorer.selectPage")}
                        checked={allSelected}
                        indeterminate={someSelected && !allSelected}
                        onCheckedChange={togglePage}
                      />
                    </TableHead>
                    {columns.map((column) => (
                      <TableHead key={column.key} className={column.className}>
                        {column.label}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((record) => {
                    const checked = selected.has(record.id);
                    return (
                      <TableRow
                        key={record.id}
                        data-state={checked ? "selected" : undefined}
                        className="cursor-pointer"
                        onClick={() => setInspecting(record)}
                      >
                        <TableCell className="w-10 pl-4" onClick={(event) => event.stopPropagation()}>
                          <Checkbox label={t("explorer.selectRecord")} checked={checked} onCheckedChange={() => toggle(record.id)} />
                        </TableCell>
                        {columns.map((column) => (
                          <TableCell key={column.key} className={column.className}>
                            {column.render(record)}
                          </TableCell>
                        ))}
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
                summary={t("explorer.pageSummary", { page: data.page })}
                loading={loading}
              />
            </div>
          )}
        </div>
      )}

      <Dialog
        open={inspecting !== null}
        onClose={() => setInspecting(null)}
        title={kindLabel ? t(kindLabel) : kind}
        description={inspecting ? `${formatDateTime(inspecting.timestamp)} · ${inspecting.id}` : undefined}
        size="lg"
        footer={
          <>
            {deviceLink ? (
              <Link to={deviceLink} className={buttonVariants({ variant: "secondary" })}>
                <MonitorSmartphone aria-hidden />
                {t("explorer.findDevice")}
              </Link>
            ) : null}
            <Button onClick={() => setInspecting(null)}>{t("common.close")}</Button>
          </>
        }
      >
        {inspecting ? <CodeBlock code={JSON.stringify(inspecting, null, 2)} /> : null}
      </Dialog>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => void mutate("delete", { ids: [...selected] }, "explorer.deletedCount")}
        title={t("explorer.deleteTitle", { count: selected.size })}
        message={
          <>
            {t("explorer.deleteMessage")}
            {mutateError ? <span className="mt-2 block text-danger">{mutateError}</span> : null}
          </>
        }
        confirmLabel={t("common.delete")}
        loading={mutating}
      />
      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => void mutate("reset", {}, "explorer.resetDone")}
        title={t("explorer.resetTitle")}
        message={
          <>
            {t("explorer.resetMessage")} {scopeDescription}
            {mutateError ? <span className="mt-2 block text-danger">{mutateError}</span> : null}
          </>
        }
        confirmLabel={t("explorer.resetConfirm")}
        loading={mutating}
      />
    </div>
  );
}
