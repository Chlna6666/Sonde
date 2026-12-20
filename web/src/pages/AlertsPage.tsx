import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { BellPlus, Pencil, Radio, Send, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ApplicationFilter } from "../components/Filters";
import { Badge, type BadgeVariant } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { Dialog } from "../components/ui/Dialog";
import { EmptyState } from "../components/ui/EmptyState";
import { Field } from "../components/ui/Field";
import { IconButton } from "../components/ui/IconButton";
import { Input, PasswordInput } from "../components/ui/Input";
import { Notice } from "../components/ui/Notice";
import { PageHeader } from "../components/ui/PageHeader";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { Select } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { Switch } from "../components/ui/Switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/Table";
import { useToast } from "../components/ui/Toast";
import { api } from "../lib/api";
import type {
  AlertDelivery,
  AlertExpression,
  AlertOperator,
  AlertRule,
  AlertSource,
  NotificationChannel,
  Application,
} from "../lib/apiTypes";
import { formatDateTime, formatNumber } from "../lib/format";
import { ALL_APPLICATIONS, useApplicationScope, useDocumentTitle, useRequest } from "../lib/hooks";
import { isOptionalHttpUrl } from "../lib/url";

type Tab = "rules" | "channels" | "deliveries";
type ChannelKind = "webhook" | "feishu" | "dingtalk" | "wecom" | "slack" | "discord" | "telegram" | "email";

const tabs = [
  { value: "rules", labelKey: "alerts.tabRules" },
  { value: "channels", labelKey: "alerts.tabChannels" },
  { value: "deliveries", labelKey: "alerts.tabDeliveries" },
] as const satisfies ReadonlyArray<{ value: Tab; labelKey: string }>;

const sources: ReadonlyArray<{ value: AlertSource; labelKey: "alerts.sourceEventCount" | "alerts.sourceMetricAverage" | "alerts.sourceMetricSum" | "alerts.sourceLogCount" | "alerts.sourceMissingData" | "alerts.sourceChangeRate" }> = [
  { value: "event_count", labelKey: "alerts.sourceEventCount" },
  { value: "metric_average", labelKey: "alerts.sourceMetricAverage" },
  { value: "metric_sum", labelKey: "alerts.sourceMetricSum" },
  { value: "log_count", labelKey: "alerts.sourceLogCount" },
  { value: "missing_data", labelKey: "alerts.sourceMissingData" },
  { value: "change_rate", labelKey: "alerts.sourceChangeRate" },
];

const operators: ReadonlyArray<{ value: AlertOperator; symbol: string }> = [
  { value: "greater_or_equal", symbol: "≥" },
  { value: "greater_than", symbol: ">" },
  { value: "less_or_equal", symbol: "≤" },
  { value: "less_than", symbol: "<" },
  { value: "equal", symbol: "=" },
];

/** The server accepts exactly these evaluation windows. */
const windows = [
  { value: "1", labelKey: "alerts.window1m" },
  { value: "5", labelKey: "alerts.window5m" },
  { value: "15", labelKey: "alerts.window15m" },
  { value: "60", labelKey: "alerts.window60m" },
] as const;

const cooldowns = [
  { value: "60", labelKey: "alerts.cooldown1m" },
  { value: "300", labelKey: "alerts.cooldown5m" },
  { value: "900", labelKey: "alerts.cooldown15m" },
  { value: "3600", labelKey: "alerts.cooldown1h" },
] as const;

const channelKinds: ReadonlyArray<{ value: ChannelKind; label: string }> = [
  { value: "webhook", label: "Webhook" },
  { value: "feishu", label: "Feishu" },
  { value: "dingtalk", label: "DingTalk" },
  { value: "wecom", label: "WeCom" },
  { value: "slack", label: "Slack" },
  { value: "discord", label: "Discord" },
  { value: "telegram", label: "Telegram" },
  { value: "email", label: "Email" },
];

function operatorSymbol(value: string): string {
  return operators.find((item) => item.value === value)?.symbol ?? value;
}

type Lists = { rules: AlertRule[]; channels: NotificationChannel[]; deliveries: AlertDelivery[] };

export function AlertsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const scope = useApplicationScope();
  const requestedTab = params.get("tab");
  const [tab, setTab] = useState<Tab>(tabs.some((item) => item.value === requestedTab) ? (requestedTab as Tab) : "rules");
  const [filterAppId, setFilterAppId] = useState<string>(() => params.get("applicationId") ?? ALL_APPLICATIONS);
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [channels, setChannels] = useState<NotificationChannel[]>([]);
  const [deliveries, setDeliveries] = useState<AlertDelivery[]>([]);
  const { loading, error, run } = useRequest();
  const [ruleDialogOpen, setRuleDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AlertRule | null>(null);
  const [channelDialogOpen, setChannelDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState<{ kind: "rule" | "channel"; id: string; name: string } | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  useDocumentTitle(t("alerts.title"));

  // Keep the open tab and application filter shareable across refresh.
  useEffect(() => {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        const before = next.toString();
        if (tab === "rules") next.delete("tab");
        else next.set("tab", tab);
        if (filterAppId === ALL_APPLICATIONS) next.delete("applicationId");
        else next.set("applicationId", filterAppId);
        return next.toString() === before ? previous : next;
      },
      { replace: true },
    );
  }, [tab, filterAppId, setParams]);

  const load = useCallback(() => {
    void run(
      async () => {
        const [ruleList, channelList, deliveryList] = await Promise.allSettled([
          api<AlertRule[]>("/api/v1/admin/alerts/rules"),
          api<NotificationChannel[]>("/api/v1/admin/alerts/channels"),
          api<AlertDelivery[]>("/api/v1/admin/alerts/deliveries?limit=50"),
        ]);
        // Deliveries may be unavailable on their own; the page is still usable without them.
        if (ruleList.status === "fulfilled") setRules(ruleList.value);
        if (channelList.status === "fulfilled") setChannels(channelList.value);
        if (deliveryList.status === "fulfilled") setDeliveries(deliveryList.value);
        if (ruleList.status === "rejected" && channelList.status === "rejected") throw ruleList.reason;
        return null;
      },
      () => {},
      t("common.error"),
    );
  }, [run, t]);

  useEffect(() => {
    load();
  }, [load]);

  async function setRuleEnabled(rule: AlertRule, enabled: boolean) {
    const next = { name: rule.name, expression: rule.query, cooldownSeconds: rule.cooldownSeconds, enabled };
    // Optimistic: the switch answers immediately and returns if the server refuses.
    setRules((current) => current.map((item) => (item.id === rule.id ? { ...item, enabled } : item)));
    try {
      await api(`/api/v1/admin/alerts/rules/${encodeURIComponent(rule.id)}`, { method: "PATCH", body: JSON.stringify(next) });
    } catch (cause) {
      setRules((current) => current.map((item) => (item.id === rule.id ? rule : item)));
      toast.error(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await api(`/api/v1/admin/alerts/${deleting.kind}s/${encodeURIComponent(deleting.id)}`, { method: "DELETE" });
      setDeleting(null);
      load();
    } catch (cause) {
      toast.error(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setDeleteBusy(false);
    }
  }

  async function testChannel(channel: NotificationChannel) {
    setTestingId(channel.id);
    try {
      await api(`/api/v1/admin/alerts/channels/${encodeURIComponent(channel.id)}/test`, { method: "POST" });
      toast.success(t("alerts.channelTestSuccess", { name: channel.name }));
    } catch (cause) {
      toast.error(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setTestingId(null);
    }
  }

  const appName = (id: string) => scope.applications.find((item) => item.id === id)?.name ?? id;
  const visibleRules = filterAppId === ALL_APPLICATIONS ? rules : rules.filter((rule) => rule.applicationId === filterAppId);
  const sourceLabel = (value: string) => sources.find((item) => item.value === value)?.labelKey;

  useEffect(() => {
    if (filterAppId === ALL_APPLICATIONS || scope.applications.length === 0) return;
    if (!scope.applications.some((app) => app.id === filterAppId)) setFilterAppId(ALL_APPLICATIONS);
  }, [filterAppId, scope.applications]);

  const openNewRule = () => {
    setEditingRule(null);
    setRuleDialogOpen(true);
  };
  const openEditRule = (rule: AlertRule) => {
    setEditingRule(rule);
    setRuleDialogOpen(true);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("alerts.title")}
        description={t("alerts.subtitle")}
        actions={
          tab === "rules" ? (
            <Button icon={<BellPlus />} onClick={openNewRule} disabled={scope.applications.length === 0}>
              {t("alerts.newRule")}
            </Button>
          ) : tab === "channels" ? (
            <Button icon={<Radio />} onClick={() => setChannelDialogOpen(true)}>
              {t("alerts.newChannel")}
            </Button>
          ) : undefined
        }
        toolbar={
          <>
            <SegmentedControl<Tab>
              label={t("alerts.tabs")}
              value={tab}
              onChange={setTab}
              options={tabs.map((item) => ({
                value: item.value,
                label: (
                  <>
                    {t(item.labelKey)}
                    <span className="font-normal text-tertiary tabular-nums">
                      {" "}
                      {item.value === "rules" ? rules.length : item.value === "channels" ? channels.length : deliveries.length}
                    </span>
                  </>
                ),
              }))}
            />
            {tab === "rules" ? (
              <ApplicationFilter
                scope={{ ...scope, applicationId: filterAppId, selectApplication: setFilterAppId }}
                allLabel={t("alerts.allApplications")}
                className="w-full sm:w-64"
              />
            ) : null}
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
      ) : (
        <div aria-busy={loading} className={loading ? "transition-opacity duration-200 ease-out opacity-60" : undefined}>
          {error ? (
            <div className="flex flex-col items-start gap-3">
              <Notice tone="danger">{error}</Notice>
              <Button size="sm" variant="secondary" onClick={load}>
                {t("common.retry")}
              </Button>
            </div>
          ) : null}

          {tab === "rules" ? (
            !error && rules.length === 0 && loading ? (
              <Skeleton className="h-48" />
            ) : visibleRules.length === 0 ? (
              <EmptyState
                icon={<BellPlus />}
                title={rules.length === 0 ? t("alerts.noRules") : t("alerts.noRulesForApp")}
                description={rules.length === 0 ? t("alerts.noRulesDescription") : undefined}
                action={
                  rules.length === 0 ? (
                    <Button icon={<BellPlus />} onClick={openNewRule}>
                      {t("alerts.newRule")}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <>
                <ul className="flex flex-col gap-3 md:hidden">
                  {visibleRules.map((rule) => {
                    const stateKey = sourceLabel(rule.query.source);
                    return (
                      <li key={rule.id} className="rounded-lg border border-border bg-card p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="truncate font-medium text-label">{rule.name}</div>
                            <div className="mt-0.5 truncate text-xs text-secondary">{appName(rule.applicationId)}</div>
                          </div>
                          <RuleStateBadge state={rule.lastState} enabled={rule.enabled} />
                        </div>
                        <div className="mt-2 text-sm text-secondary tabular-nums">
                          {stateKey ? t(stateKey) : rule.query.source} {operatorSymbol(rule.query.operator)}{" "}
                          {formatNumber(rule.query.threshold)}
                          <span> · {t("alerts.minutesShort", { count: rule.query.windowMinutes })}</span>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-separator pt-3">
                          <div className="flex items-center gap-2 text-xs text-secondary">
                            <Switch
                              label={t("alerts.enabled")}
                              checked={rule.enabled}
                              onCheckedChange={(value) => void setRuleEnabled(rule, value)}
                            />
                            <span>{t("alerts.enabled")}</span>
                          </div>
                          <div className="flex items-center gap-0.5">
                            <IconButton label={t("common.edit")} icon={<Pencil />} onClick={() => openEditRule(rule)} />
                            <IconButton
                              label={t("common.delete")}
                              icon={<Trash2 />}
                              variant="danger"
                              onClick={() => setDeleting({ kind: "rule", id: rule.id, name: rule.name })}
                            />
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("alerts.ruleName")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("alerts.application")}</TableHead>
                    <TableHead>{t("alerts.condition")}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t("alerts.cooldown")}</TableHead>
                    <TableHead>{t("alerts.state")}</TableHead>
                    <TableHead>{t("alerts.enabled")}</TableHead>
                    <TableHead className="w-12">
                      <span className="sr-only">{t("common.actions")}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleRules.map((rule) => {
                    const stateKey = sourceLabel(rule.query.source);
                    return (
                      <TableRow key={rule.id}>
                        <TableCell>
                          <span className="block max-w-[9rem] truncate font-medium sm:max-w-[16rem]">{rule.name}</span>
                        </TableCell>
                        <TableCell className="hidden max-w-[12rem] truncate md:table-cell">{appName(rule.applicationId)}</TableCell>
                        <TableCell className="text-sm tabular-nums sm:whitespace-nowrap">
                          {stateKey ? t(stateKey) : rule.query.source} {operatorSymbol(rule.query.operator)} {formatNumber(rule.query.threshold)}
                          <span className="text-secondary"> · {t("alerts.minutesShort", { count: rule.query.windowMinutes })}</span>
                        </TableCell>
                        <TableCell className="hidden whitespace-nowrap text-secondary tabular-nums lg:table-cell">
                          {t("alerts.minutesShort", { count: Math.round(rule.cooldownSeconds / 60) })}
                        </TableCell>
                        <TableCell>
                          <RuleStateBadge state={rule.lastState} enabled={rule.enabled} />
                        </TableCell>
                        <TableCell>
                          <Switch label={t("alerts.enabled")} checked={rule.enabled} onCheckedChange={(value) => void setRuleEnabled(rule, value)} />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-0.5">
                            <IconButton
                              label={t("common.edit")}
                              icon={<Pencil />}
                              onClick={() => openEditRule(rule)}
                            />
                            <IconButton
                              label={t("common.delete")}
                              icon={<Trash2 />}
                              variant="danger"
                              onClick={() => setDeleting({ kind: "rule", id: rule.id, name: rule.name })}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
                </div>
              </>
            )
          ) : null}

          {tab === "channels" ? (
            !error && channels.length === 0 && loading ? (
              <Skeleton className="h-48" />
            ) : channels.length === 0 ? (
              <EmptyState
                icon={<Radio />}
                title={t("alerts.noChannels")}
                description={t("alerts.noChannelsDescription")}
                action={
                  <Button icon={<Radio />} onClick={() => setChannelDialogOpen(true)}>
                    {t("alerts.newChannel")}
                  </Button>
                }
              />
            ) : (
              <>
                <ul className="flex flex-col gap-3 md:hidden">
                  {channels.map((channel) => (
                    <li key={channel.id} className="rounded-lg border border-border bg-card p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate font-medium text-label">{channel.name}</div>
                          <div className="mt-0.5 truncate font-mono text-xs text-secondary">{channelTarget(channel)}</div>
                        </div>
                        <Badge>{channelKinds.find((item) => item.value === channel.kind)?.label ?? channel.kind}</Badge>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-separator pt-3">
                        <span className="text-xs text-secondary tabular-nums">{formatDateTime(channel.createdAt)}</span>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={<Send />}
                            onClick={() => void testChannel(channel)}
                            loading={testingId === channel.id}
                          >
                            {t("alerts.sendTest")}
                          </Button>
                          <IconButton
                            label={t("common.delete")}
                            icon={<Trash2 />}
                            variant="danger"
                            onClick={() => setDeleting({ kind: "channel", id: channel.id, name: channel.name })}
                          />
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("alerts.channelName")}</TableHead>
                    <TableHead>{t("alerts.channelKind")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("alerts.target")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("applications.createdAt")}</TableHead>
                    <TableHead className="w-24">
                      <span className="sr-only">{t("common.actions")}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {channels.map((channel) => (
                    <TableRow key={channel.id}>
                      <TableCell className="max-w-[16rem] truncate font-medium">{channel.name}</TableCell>
                      <TableCell>
                        <Badge>{channelKinds.find((item) => item.value === channel.kind)?.label ?? channel.kind}</Badge>
                      </TableCell>
                      <TableCell className="hidden max-w-[18rem] truncate font-mono text-xs text-secondary md:table-cell">{channelTarget(channel)}</TableCell>
                      <TableCell className="hidden whitespace-nowrap text-secondary tabular-nums sm:table-cell">{formatDateTime(channel.createdAt)}</TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="secondary" size="sm" icon={<Send />} onClick={() => void testChannel(channel)} loading={testingId === channel.id}>
                            {t("alerts.sendTest")}
                          </Button>
                          <IconButton
                            label={t("common.delete")}
                            icon={<Trash2 />}
                            variant="danger"
                            onClick={() => setDeleting({ kind: "channel", id: channel.id, name: channel.name })}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
                </div>
              </>
            )
          ) : null}

          {tab === "deliveries" ? (
            !error && deliveries.length === 0 && loading ? (
              <Skeleton className="h-48" />
            ) : deliveries.length === 0 ? (
              <EmptyState icon={<Send />} title={t("alerts.noDeliveries")} description={t("alerts.noDeliveriesDescription")} />
            ) : (
              <>
                <ul className="flex flex-col gap-3 md:hidden">
                  {deliveries.map((delivery) => {
                    const tone: BadgeVariant =
                      delivery.status === "delivered" ? "success" : delivery.status === "pending" ? "warning" : "danger";
                    return (
                      <li key={delivery.id} className="rounded-lg border border-border bg-card p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="truncate font-medium text-label">{delivery.ruleName ?? delivery.ruleId}</div>
                            <div className="mt-0.5 truncate text-xs text-secondary">
                              {delivery.channelName ?? delivery.channelId}
                            </div>
                          </div>
                          <Badge size="sm" variant={tone} dot>
                            {delivery.status === "delivered"
                              ? t("alerts.deliveryDelivered")
                              : delivery.status === "pending"
                                ? t("alerts.deliveryPending")
                                : t("alerts.deliveryFailed")}
                          </Badge>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-secondary tabular-nums">
                          <span>{formatDateTime(delivery.createdAt)}</span>
                          <span>
                            {t("alerts.attempts")}: {delivery.attempts}
                          </span>
                        </div>
                        {delivery.lastError ? (
                          <div className="mt-1 text-xs text-danger">{delivery.lastError}</div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
                <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("alerts.deliveredAt")}</TableHead>
                    <TableHead>{t("alerts.deliveryRule")}</TableHead>
                    <TableHead>{t("alerts.deliveryChannel")}</TableHead>
                    <TableHead>{t("alerts.status")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("alerts.attempts")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("alerts.lastError")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deliveries.map((delivery) => {
                    // The server records exactly three delivery states.
                    const tone: BadgeVariant = delivery.status === "delivered" ? "success" : delivery.status === "pending" ? "warning" : "danger";
                    return (
                      <TableRow key={delivery.id}>
                        <TableCell className="whitespace-nowrap text-secondary tabular-nums">{formatDateTime(delivery.createdAt)}</TableCell>
                        <TableCell className="max-w-[14rem] truncate font-medium">{delivery.ruleName ?? delivery.ruleId}</TableCell>
                        <TableCell className="max-w-[14rem] truncate">{delivery.channelName ?? delivery.channelId}</TableCell>
                        <TableCell>
                          <Badge size="sm" variant={tone} dot>
                            {delivery.status === "delivered"
                              ? t("alerts.deliveryDelivered")
                              : delivery.status === "pending"
                                ? t("alerts.deliveryPending")
                                : t("alerts.deliveryFailed")}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden tabular-nums sm:table-cell">{delivery.attempts}</TableCell>
                        <TableCell className="hidden max-w-[20rem] truncate text-xs text-danger md:table-cell" title={delivery.lastError}>
                          {delivery.lastError ?? "—"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
                </div>
              </>
            )
          ) : null}
        </div>
      )}

      <RuleDialog
        open={ruleDialogOpen}
        onClose={() => {
          setRuleDialogOpen(false);
          setEditingRule(null);
        }}
        applications={scope.applications}
        defaultApplicationId={
          filterAppId !== ALL_APPLICATIONS
            ? filterAppId
            : scope.applicationId === ALL_APPLICATIONS
              ? ""
              : scope.applicationId
        }
        editing={editingRule}
        onSaved={load}
      />
      <ChannelDialog open={channelDialogOpen} onClose={() => setChannelDialogOpen(false)} onCreated={load} />

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
        title={deleting?.kind === "rule" ? t("alerts.deleteRuleTitle", { name: deleting.name }) : t("alerts.deleteChannelTitle", { name: deleting?.name ?? "" })}
        message={deleting?.kind === "rule" ? t("alerts.deleteRuleMessage") : t("alerts.deleteChannelMessage")}
        confirmLabel={t("common.delete")}
        loading={deleteBusy}
      />
    </div>
  );
}

/** "firing" is the one state that needs attention; everything else stays quiet. */
function RuleStateBadge({ state, enabled }: { state: string; enabled: boolean }) {
  const { t } = useTranslation();
  if (!enabled) return <Badge size="sm">{t("alerts.stateDisabled")}</Badge>;
  if (state === "firing") return <Badge size="sm" variant="danger" dot>{t("alerts.stateFiring")}</Badge>;
  if (state.startsWith("pending:")) return <Badge size="sm" variant="warning" dot>{t("alerts.statePending")}</Badge>;
  return <Badge size="sm" variant="success" dot>{t("alerts.stateOk")}</Badge>;
}

/** Only the destination's host or chat id is shown; the URL and token stay out of the table. */
function channelTarget(channel: NotificationChannel): string {
  if (channel.kind === "telegram") return `chat ${String(channel.config.chatId ?? "")}`;
  try {
    return new URL(String(channel.config.url ?? "")).host;
  } catch {
    return "—";
  }
}

interface RuleDialogProps {
  open: boolean;
  onClose: () => void;
  applications: ReadonlyArray<Application>;
  defaultApplicationId: string;
  editing: AlertRule | null;
  onSaved: () => void;
}

function RuleDialog({ open, onClose, applications, defaultApplicationId, editing, onSaved }: RuleDialogProps) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [applicationId, setApplicationId] = useState("");
  const [source, setSource] = useState<AlertSource>("event_count");
  const [operator, setOperator] = useState<AlertOperator>("greater_or_equal");
  const [threshold, setThreshold] = useState("10");
  const [windowMinutes, setWindowMinutes] = useState<string>("5");
  const [cooldown, setCooldown] = useState<string>("300");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (editing) {
      setName(editing.name);
      setApplicationId(editing.applicationId);
      setSource(editing.query.source);
      setOperator(editing.query.operator);
      setThreshold(String(editing.query.threshold));
      setWindowMinutes(String(editing.query.windowMinutes));
      setCooldown(String(editing.cooldownSeconds));
      return;
    }
    setName("");
    setApplicationId(defaultApplicationId || (applications.length === 1 ? applications[0].id : ""));
    setSource("event_count");
    setOperator("greater_or_equal");
    setThreshold("10");
    setWindowMinutes("5");
    setCooldown("300");
  }, [open, defaultApplicationId, editing, applications]);

  const thresholdValue = Number(threshold);
  const invalid = !name.trim() || !applicationId || threshold.trim() === "" || !Number.isFinite(thresholdValue);
  const sourceKey = sources.find((item) => item.value === source)?.labelKey;
  const selectedWindow = windows.find((item) => item.value === windowMinutes);
  const selectedCooldown = cooldowns.find((item) => item.value === cooldown);
  const summary = t("alerts.ruleSummary", {
    source: sourceKey ? t(sourceKey) : source,
    operator: operatorSymbol(operator),
    threshold: threshold.trim() === "" ? "…" : threshold,
    window: selectedWindow ? t(selectedWindow.labelKey) : t("alerts.minutesShort", { count: Number(windowMinutes) || 0 }),
    cooldown: selectedCooldown
      ? t(selectedCooldown.labelKey)
      : t("alerts.minutesShort", { count: Math.round((Number(cooldown) || 0) / 60) }),
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invalid) return;
    setSaving(true);
    setError("");
    const expression: AlertExpression = {
      source,
      operator,
      threshold: thresholdValue,
      windowMinutes: Number(windowMinutes),
      consecutiveHits: editing?.query.consecutiveHits ?? 1,
      filters: editing?.query.filters ?? [],
    };
    try {
      if (editing) {
        await api(`/api/v1/admin/alerts/rules/${encodeURIComponent(editing.id)}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: name.trim(),
            expression,
            cooldownSeconds: Number(cooldown),
            enabled: editing.enabled,
          }),
        });
      } else {
        await api("/api/v1/admin/alerts/rules", {
          method: "POST",
          body: JSON.stringify({ applicationId, name: name.trim(), cooldownSeconds: Number(cooldown), expression }),
        });
      }
      onClose();
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title={editing ? t("alerts.editRule") : t("alerts.newRule")}
      description={t("alerts.newRuleDescription")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="rule-form" loading={saving} disabled={invalid}>
            {editing ? t("common.save") : t("common.create")}
          </Button>
        </>
      }
    >
      <form id="rule-form" onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
        <Field label={t("alerts.ruleName")}>
          <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={128} autoFocus required />
        </Field>
        <Field label={t("alerts.application")}>
          <Select<string>
            label={t("alerts.application")}
            value={applicationId}
            onChange={setApplicationId}
            placeholder={t("alerts.selectApplication")}
            options={applications.map((item) => ({ value: item.id, label: item.name }))}
            disabled={Boolean(editing)}
          />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t("alerts.source")}>
            <Select<AlertSource>
              label={t("alerts.source")}
              value={source}
              onChange={setSource}
              options={sources.map((item) => ({ value: item.value, label: t(item.labelKey) }))}
            />
          </Field>
          <Field label={t("alerts.operator")}>
            <Select<AlertOperator>
              label={t("alerts.operator")}
              value={operator}
              onChange={setOperator}
              options={operators.map((item) => ({ value: item.value, label: `${item.symbol}  ${t(`alerts.op.${item.value}`)}` }))}
            />
          </Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label={t("alerts.threshold")} error={threshold.trim() !== "" && !Number.isFinite(thresholdValue) ? t("alerts.thresholdInvalid") : undefined}>
            <Input
              type="number"
              step="any"
              inputMode="decimal"
              value={threshold}
              onChange={(event) => setThreshold(event.target.value)}
              invalid={threshold.trim() !== "" && !Number.isFinite(thresholdValue)}
              required
            />
          </Field>
          <Field label={t("alerts.window")} hint={t("alerts.windowHint")}>
            <Select<string>
              label={t("alerts.window")}
              value={windowMinutes}
              onChange={setWindowMinutes}
              options={windows.map((item) => ({ value: item.value, label: t(item.labelKey) }))}
            />
          </Field>
          <Field label={t("alerts.cooldown")} hint={t("alerts.cooldownHint")}>
            <Select<string>
              label={t("alerts.cooldown")}
              value={cooldown}
              onChange={setCooldown}
              options={cooldowns.map((item) => ({ value: item.value, label: t(item.labelKey) }))}
            />
          </Field>
        </div>
        <Notice tone="info">{summary}</Notice>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </form>
    </Dialog>
  );
}

interface ChannelDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

function ChannelDialog({ open, onClose, onCreated }: ChannelDialogProps) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ChannelKind>("webhook");
  const [url, setUrl] = useState("");
  const [botToken, setBotToken] = useState("");
  const [chatId, setChatId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setName("");
    setKind("webhook");
    setUrl("");
    setBotToken("");
    setChatId("");
    setError("");
  }, [open]);

  const telegram = kind === "telegram";
  const urlValid = telegram || (url.trim() !== "" && isOptionalHttpUrl(url));
  const invalid = !name.trim() || !urlValid || (telegram && (!botToken.trim() || !chatId.trim()));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invalid) return;
    setSaving(true);
    setError("");
    const config = telegram ? { botToken: botToken.trim(), chatId: chatId.trim() } : { url: url.trim() };
    try {
      await api("/api/v1/admin/alerts/channels", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), kind, config, enabled: true }),
      });
      onClose();
      onCreated();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title={t("alerts.newChannel")}
      description={t("alerts.newChannelDescription")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="new-channel" loading={saving} disabled={invalid}>
            {t("common.create")}
          </Button>
        </>
      }
    >
      <form id="new-channel" onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t("alerts.channelName")}>
            <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={128} autoFocus required />
          </Field>
          <Field label={t("alerts.channelKind")}>
            <Select<ChannelKind>
              label={t("alerts.channelKind")}
              value={kind}
              onChange={setKind}
              options={channelKinds.map((item) => ({ value: item.value, label: item.label }))}
            />
          </Field>
        </div>
        {telegram ? (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t("alerts.botToken")} hint={t("alerts.secretHint")}>
              <PasswordInput value={botToken} onChange={(event) => setBotToken(event.target.value)} autoComplete="off" required />
            </Field>
            <Field label={t("alerts.chatId")}>
              <Input value={chatId} onChange={(event) => setChatId(event.target.value)} autoComplete="off" required />
            </Field>
          </div>
        ) : (
          <Field
            label={t("alerts.webhookUrl")}
            hint={t("alerts.secretHint")}
            error={!telegram && url.trim() !== "" && !isOptionalHttpUrl(url) ? t("common.invalidUrl") : undefined}
          >
            <PasswordInput
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://"
              autoComplete="off"
              spellCheck={false}
              invalid={!telegram && url.trim() !== "" && !isOptionalHttpUrl(url)}
              required
            />
          </Field>
        )}
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </form>
    </Dialog>
  );
}
