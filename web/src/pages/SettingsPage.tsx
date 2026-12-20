import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ShieldCheck, ShieldOff } from "lucide-react";
import QRCode from "qrcode";
import { useTranslation } from "react-i18next";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { CodeBlock } from "../components/ui/CodeBlock";
import { CopyButton } from "../components/ui/CopyButton";
import { Card, CardContent, CardFooter, CardHeader } from "../components/ui/Card";
import { DescriptionList } from "../components/ui/DescriptionList";
import { Dialog } from "../components/ui/Dialog";
import { Field } from "../components/ui/Field";
import { Input, PasswordInput } from "../components/ui/Input";
import { Notice } from "../components/ui/Notice";
import { PageHeader } from "../components/ui/PageHeader";
import { Pagination } from "../components/ui/Pagination";
import { Select } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/Table";
import { useToast } from "../components/ui/Toast";
import { api } from "../lib/api";
import type { AuditLog, AuditLogPage, SystemSettings } from "../lib/apiTypes";
import { formatDateTime } from "../lib/format";
import { useDocumentTitle, useRequest } from "../lib/hooks";
import { timezoneSelectOptions } from "../lib/timezone";
import { useCurrentUser } from "../lib/useCurrentUser";

const AUDIT_PAGE_SIZE = 15;

/** Resource types the server writes audit records for. */
const auditResources = [
  "application",
  "user",
  "api_key",
  "alert_rule",
  "notification_channel",
  "telemetry",
  "migration",
  "system",
] as const;

type AuditAction = (typeof auditActions)[number];
type AuditResource = (typeof auditResources)[number];

/** Actions with a translated label; anything else is shown as the server wrote it. */
const auditActions = [
  "application.created",
  "application.updated",
  "application.deleted",
  "application.exported",
  "application.imported",
  "application.member_granted",
  "application.member_revoked",
  "api_key.created",
  "api_key.revoked",
  "api_key.regenerated",
  "api_key.deleted",
  "api_key.cleared_revoked",
  "alert_rule.created",
  "alert_rule.updated",
  "alert_rule.deleted",
  "notification_channel.created",
  "notification_channel.updated",
  "notification_channel.deleted",
  "user.created",
  "user.updated",
  "user.deleted",
  "user.password_reset",
  "user.applications_assigned",
  "user.signed_in",
  "user.sign_in_failed",
  "user.2fa_enabled",
  "user.2fa_disabled",
  "telemetry.records_deleted",
  "telemetry.records_reset",
  "telemetry.invalid_data_deleted",
  "migration.d1_imported",
  "system.setup_completed",
  "system.settings_updated",
  "system.backup_export_requested",
  "system.backup_restored",
] as const;

function isAuditAction(value: string): value is AuditAction {
  return (auditActions as ReadonlyArray<string>).includes(value);
}

function isAuditResource(value: string): value is AuditResource {
  return (auditResources as ReadonlyArray<string>).includes(value);
}

export function SettingsPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("settings.title"));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("settings.title")} description={t("settings.subtitle")} />
      <TwoFactorCard />
      <SystemSettingsCard />
      <AuditLogCard />
    </div>
  );
}

function TwoFactorCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const user = useCurrentUser();
  const [enabled, setEnabled] = useState(Boolean(user?.totpEnabled));
  const [dialog, setDialog] = useState<"enable" | "disable" | null>(null);

  useEffect(() => {
    setEnabled(Boolean(user?.totpEnabled));
  }, [user?.totpEnabled]);

  const close = () => setDialog(null);

  return (
    <>
      <Card>
        <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-fill text-secondary [&_svg]:size-[18px]">
              {enabled ? <ShieldCheck /> : <ShieldOff />}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-medium text-label">{t("settings.twoFactor")}</div>
              <p className="text-xs text-secondary">{enabled ? t("settings.twoFactorOnHint") : t("settings.twoFactorOffHint")}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <Badge variant={enabled ? "success" : "neutral"} dot>
              {enabled ? t("settings.twoFactorOn") : t("settings.twoFactorOff")}
            </Badge>
            <Button variant={enabled ? "dangerPlain" : "secondary"} size="sm" onClick={() => setDialog(enabled ? "disable" : "enable")}>
              {enabled ? t("settings.twoFactorDisable") : t("settings.twoFactorEnable")}
            </Button>
          </div>
        </CardContent>
      </Card>
      {dialog === "enable" ? (
        <EnableTwoFactorDialog
          onClose={close}
          onEnabled={() => {
            setEnabled(true);
            close();
            toast.success(t("settings.twoFactorEnabled"));
          }}
        />
      ) : null}
      {dialog === "disable" ? (
        <DisableTwoFactorDialog
          onClose={close}
          onDisabled={() => {
            setEnabled(false);
            close();
            toast.success(t("settings.twoFactorDisabled"));
          }}
        />
      ) : null}
    </>
  );
}

interface TwoFactorDialogProps {
  onClose: () => void;
}

function EnableTwoFactorDialog({ onClose, onEnabled }: TwoFactorDialogProps & { onEnabled: () => void }) {
  const { t } = useTranslation();
  const [setup, setSetup] = useState<{ secret: string; otpauthUri: string; qr: string } | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const { loading, error, run } = useRequest();

  useEffect(() => {
    void run(
      async () => {
        const data = await api<{ secret: string; otpauthUri: string }>("/api/v1/auth/2fa/setup", { method: "POST" });
        // Only a genuine otpauth URI is ever turned into a link or a code.
        const otpauthUri = data.otpauthUri.startsWith("otpauth://totp/") ? data.otpauthUri : "";
        const qr = otpauthUri
          ? await QRCode.toDataURL(otpauthUri, {
              margin: 2,
              width: 220,
              // A QR code must stay pure black on white to scan in either appearance.
              color: { dark: "#000000", light: "#ffffff" },
            }).catch(() => "")
          : "";
        return { secret: data.secret, otpauthUri, qr };
      },
      setSetup,
      t("common.error"),
    );
  }, [run, t]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!setup || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      await api("/api/v1/auth/2fa/enable", {
        method: "POST",
        body: JSON.stringify({ secret: setup.secret, code: code.trim(), password }),
      });
      onEnabled();
    } catch (cause) {
      setSaveError(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  const ready = Boolean(setup) && code.length === 6 && password !== "";

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!saving}
      size="md"
      title={t("settings.twoFactorEnable")}
      description={t("settings.twoFactorSetupDescription")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="enable-2fa" loading={saving} disabled={!ready}>
            {t("settings.twoFactorEnable")}
          </Button>
        </>
      }
    >
      {loading || (!setup && !error) ? (
        <Skeleton className="h-[320px]" />
      ) : error ? (
        <Notice tone="danger">{error}</Notice>
      ) : setup ? (
        <form id="enable-2fa" onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            {setup.qr ? (
              // The white mat is required by the scanner, so it does not follow the dark appearance.
              <img src={setup.qr} alt={t("settings.qrAlt")} width={220} height={220} className="size-[220px] shrink-0 rounded-lg bg-white p-2" />
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="text-sm text-secondary">{t("settings.twoFactorScanHint")}</p>
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-fill px-3 py-2">
                <code className="min-w-0 flex-1 select-all break-all font-mono text-xs text-label">{setup.secret}</code>
                <CopyButton size="sm" variant="secondary" value={setup.secret} />
              </div>
              {setup.otpauthUri ? (
                <a href={setup.otpauthUri} className="mt-2 inline-block text-xs text-accent hover:underline">
                  {t("settings.twoFactorOpenInApp")}
                </a>
              ) : null}
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t("login.twoFactorCode")}>
              <Input
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                className="font-mono tracking-[0.3em]"
                required
              />
            </Field>
            <Field label={t("login.password")} hint={t("settings.twoFactorPasswordHint")}>
              <PasswordInput name="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            </Field>
          </div>
          {saveError ? <Notice tone="danger">{saveError}</Notice> : null}
        </form>
      ) : null}
    </Dialog>
  );
}

function DisableTwoFactorDialog({ onClose, onDisabled }: TwoFactorDialogProps & { onDisabled: () => void }) {
  const { t } = useTranslation();
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setSaveError("");
    try {
      await api("/api/v1/auth/2fa/disable", {
        method: "POST",
        body: JSON.stringify({ code: code.trim(), password }),
      });
      onDisabled();
    } catch (cause) {
      setSaveError(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  const ready = code.length === 6 && password !== "";

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!saving}
      role="alertdialog"
      title={t("settings.twoFactorDisable")}
      description={t("settings.twoFactorDisableDescription")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="disable-2fa" variant="danger" loading={saving} disabled={!ready}>
            {t("settings.twoFactorDisable")}
          </Button>
        </>
      }
    >
      <form id="disable-2fa" onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
        <Field label={t("login.twoFactorCode")}>
          <Input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            className="font-mono tracking-[0.3em]"
            autoFocus
            required
          />
        </Field>
        <Field label={t("login.password")}>
          <PasswordInput name="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </Field>
        {saveError ? <Notice tone="danger">{saveError}</Notice> : null}
      </form>
    </Dialog>
  );
}

function SystemSettingsCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [timezone, setTimezone] = useState("");
  const [locale, setLocale] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const { loading, error, run } = useRequest();

  const load = useCallback(() => {
    void run(
      () => api<SystemSettings>("/api/v1/admin/system/settings"),
      (data) => {
        setSettings(data);
        setTimezone(data.timezone);
        setLocale(data.locale);
      },
      t("common.error"),
    );
  }, [run, t]);

  useEffect(() => {
    load();
  }, [load]);

  const dirty = settings !== null && (timezone !== settings.timezone || locale !== settings.locale);
  const timezoneOptions = useMemo(() => timezoneSelectOptions(settings?.timezone ?? timezone), [settings?.timezone, timezone]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setSaveError("");
    try {
      await api("/api/v1/admin/system/settings", { method: "PATCH", body: JSON.stringify({ timezone, locale }) });
      toast.success(t("settings.saved"));
      load();
    } catch (cause) {
      setSaveError(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader title={t("settings.systemTitle")} description={t("settings.systemDescription")} />
      <CardContent className="grid gap-8 pt-4 lg:grid-cols-2">
        {loading && !settings ? (
          <Skeleton className="h-40" />
        ) : error && !settings ? (
          <Notice tone="danger">{error}</Notice>
        ) : (
          <form id="system-settings" onSubmit={(event) => void save(event)} className="flex flex-col gap-5">
            <Field label={t("settings.timezone")} hint={t("settings.timezoneHint")}>
              <Select<string>
                label={t("settings.timezone")}
                value={timezone}
                onChange={setTimezone}
                options={timezoneOptions}
                placeholder={settings?.timezone ?? ""}
                searchable
                searchPlaceholder={t("settings.timezoneSearch")}
                emptyLabel={t("common.noMatches")}
              />
            </Field>
            <Field label={t("settings.defaultLanguage")} hint={t("settings.defaultLanguageHint")}>
              <Select<string>
                label={t("settings.defaultLanguage")}
                value={locale}
                onChange={setLocale}
                placeholder={settings?.locale ?? ""}
                options={[
                  { value: "zh-CN", label: "简体中文" },
                  { value: "en", label: "English" },
                ]}
              />
            </Field>
            {saveError ? <Notice tone="danger">{saveError}</Notice> : null}
          </form>
        )}
        {settings ? (
          <DescriptionList
            items={[
              { label: t("settings.serverTime"), value: formatDateTime(settings.serverTime) },
              { label: t("settings.version"), value: settings.version ?? "—" },
              { label: t("settings.database"), value: settings.databaseBackend ?? "—" },
              { label: t("settings.secureCookies"), value: settings.secureCookie ? t("settings.on") : t("settings.off") },
            ]}
          />
        ) : null}
      </CardContent>
      <CardFooter>
        <span className="text-xs text-tertiary">{t("settings.systemHint")}</span>
        <Button type="submit" form="system-settings" loading={saving} disabled={!dirty}>
          {t("common.save")}
        </Button>
      </CardFooter>
    </Card>
  );
}

function AuditLogCard() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [resourceType, setResourceType] = useState("");
  const [data, setData] = useState<AuditLogPage | null>(null);
  const [inspect, setInspect] = useState<AuditLog | null>(null);
  const { loading, error, run } = useRequest();

  useEffect(() => {
    setPage(1);
  }, [resourceType]);

  const load = useCallback(() => {
    const query = new URLSearchParams({ page: String(page), pageSize: String(AUDIT_PAGE_SIZE) });
    if (resourceType) query.set("resourceType", resourceType);
    void run(() => api<AuditLogPage>(`/api/v1/admin/audit?${query}`), setData, t("common.error"));
  }, [page, resourceType, run, t]);

  useEffect(() => {
    load();
  }, [load]);

  const actionLabel = (action: string) => (isAuditAction(action) ? t(`audit.action.${action}`) : action);
  const resourceLabel = (type: string) => (isAuditResource(type) ? t(`audit.resource.${type}`) : type);
  const items = data?.items ?? [];

  return (
    <Card>
      <CardHeader
        title={t("settings.auditTitle")}
        description={t("settings.auditDescription")}
        actions={
          <Select<string>
            label={t("settings.auditFilter")}
            value={resourceType}
            onChange={setResourceType}
            placeholder={t("settings.auditFilterAll")}
            options={auditResources.map((type) => ({ value: type, label: resourceLabel(type) }))}
            size="sm"
            className="w-48"
          />
        }
      />
      <CardContent className="pt-4">
        {error ? (
          <div className="flex flex-col items-start gap-3">
            <Notice tone="danger">{error}</Notice>
            <Button size="sm" variant="secondary" onClick={load}>
              {t("common.retry")}
            </Button>
          </div>
        ) : !data ? (
          <Skeleton className="h-64" />
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-tertiary">{t("settings.auditEmpty")}</p>
        ) : (
          <>
            <div className="hidden md:block">
              <Table bare>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-5">{t("settings.auditTime")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("settings.auditActor")}</TableHead>
                    <TableHead>{t("settings.auditAction")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("settings.auditResource")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((log) => (
                    <TableRow key={log.id} className="cursor-pointer" onClick={() => setInspect(log)}>
                      <TableCell className="whitespace-nowrap text-secondary tabular-nums">{formatDateTime(log.createdAt)}</TableCell>
                      <TableCell className="hidden sm:table-cell">{log.actorUsername ?? "—"}</TableCell>
                      <TableCell className="font-medium">{actionLabel(log.action)}</TableCell>
                      <TableCell className="hidden text-secondary md:table-cell">
                        {resourceLabel(log.resourceType)}
                        {log.resourceId ? <span className="ml-2 font-mono text-xs">{log.resourceId}</span> : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="-mx-5 divide-y divide-separator md:hidden">
              {items.map((log) => (
                <li key={log.id}>
                  <button
                    type="button"
                    onClick={() => setInspect(log)}
                    className="flex w-full flex-col gap-1 px-5 py-3 text-left transition-colors duration-150 ease-out hover:bg-hover"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0 text-sm font-medium leading-snug text-label">{actionLabel(log.action)}</span>
                      <span className="shrink-0 pt-0.5 text-caption text-tertiary tabular-nums">{formatDateTime(log.createdAt)}</span>
                    </span>
                    <span className="flex items-center justify-between gap-3 text-xs text-secondary">
                      <span className="truncate">
                        {log.actorUsername ?? "—"} · {resourceLabel(log.resourceType)}
                      </span>
                      {log.resourceId ? <span className="truncate font-mono text-tertiary">{log.resourceId}</span> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
      {data ? (
        <Pagination
          page={data.page}
          hasPrevious={data.page > 1}
          hasNext={data.hasMore}
          onPrevious={() => setPage((current) => Math.max(1, current - 1))}
          onNext={() => setPage((current) => current + 1)}
          loading={loading}
        />
      ) : null}

      <Dialog
        open={inspect !== null}
        onClose={() => setInspect(null)}
        title={inspect ? actionLabel(inspect.action) : ""}
        description={inspect ? `${inspect.resourceType}${inspect.resourceId ? `:${inspect.resourceId}` : ""}` : undefined}
        size="lg"
        footer={<Button onClick={() => setInspect(null)}>{t("common.close")}</Button>}
      >
        {inspect ? (
          <div className="flex flex-col gap-4">
            <DescriptionList
              items={[
                { label: t("settings.auditTime"), value: formatDateTime(inspect.createdAt) },
                { label: t("settings.auditActor"), value: inspect.actorUsername ?? (inspect.actorUserId ?? "—"), mono: !inspect.actorUsername },
                { label: t("settings.auditAction"), value: inspect.action, mono: true },
              ]}
            />
            <CodeBlock title={t("settings.auditMetadata")} code={JSON.stringify(inspect.metadata, null, 2)} />
          </div>
        ) : null}
      </Dialog>
    </Card>
  );
}
