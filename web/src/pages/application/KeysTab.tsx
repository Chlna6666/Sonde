import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Ellipsis, Eraser, KeyRound, Plus, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Dialog } from "../../components/ui/Dialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { Field } from "../../components/ui/Field";
import { IconButton } from "../../components/ui/IconButton";
import { KeyReveal } from "../../components/ui/Identity";
import { Input } from "../../components/ui/Input";
import { Menu, MenuItem } from "../../components/ui/Menu";
import { Notice } from "../../components/ui/Notice";
import { Select } from "../../components/ui/Select";
import { Skeleton } from "../../components/ui/Skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/Table";
import { useToast } from "../../components/ui/Toast";
import { api } from "../../lib/api";
import type { ApiKey } from "../../lib/apiTypes";
import { formatDate, formatDateTime } from "../../lib/format";
import { useRequest } from "../../lib/hooks";
import { applicationPath, DEFAULT_KEY_NAME, type ApplicationTabProps } from "./shared";

type Pending = { action: "revoke" | "delete" | "regenerate"; key: ApiKey };

export function KeysTab({ application, environments }: ApplicationTabProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const { loading, error, run } = useRequest();
  const [createOpen, setCreateOpen] = useState(false);
  const [revealed, setRevealed] = useState<{ title: string; key: string } | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [clearing, setClearing] = useState(false);

  const base = `${applicationPath(application.id)}/keys`;

  const load = useCallback(() => {
    void run(() => api<ApiKey[]>(base), setKeys, t("common.error"));
  }, [base, run, t]);

  useEffect(() => {
    load();
  }, [load]);

  async function confirmPending() {
    if (!pending) return;
    const { action, key } = pending;
    setConfirming(true);
    try {
      if (action === "revoke") {
        await api(`${base}/${encodeURIComponent(key.id)}/revoke`, { method: "POST" });
      } else if (action === "delete") {
        await api(`${base}/${encodeURIComponent(key.id)}`, { method: "DELETE" });
      } else {
        const result = await api<{ key: string }>(`${base}/${encodeURIComponent(key.id)}/regenerate`, { method: "POST" });
        setRevealed({ title: t("applications.regeneratedKeyTitle", { name: key.name }), key: result.key });
      }
      setPending(null);
      load();
    } catch (cause) {
      toast.error(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setConfirming(false);
    }
  }

  async function clearRevoked() {
    setClearing(true);
    try {
      const result = await api<{ deleted: number }>(`${base}/revoked`, { method: "DELETE" });
      toast.success(t("applications.revokedKeysCleared", { count: result.deleted }));
      load();
    } catch (cause) {
      toast.error(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setClearing(false);
    }
  }

  const revoked = keys.filter((key) => !key.isActive).length;
  const keyMenu = (key: ApiKey) => (
    <Menu trigger={<IconButton label={t("common.actions")} icon={<Ellipsis />} tooltip={false} />}>
      {key.isActive ? (
        <MenuItem onSelect={() => setPending({ action: "regenerate", key })}>
          <RefreshCw />
          {t("applications.regenerateKey")}
        </MenuItem>
      ) : null}
      {key.isActive ? (
        <MenuItem tone="danger" onSelect={() => setPending({ action: "revoke", key })}>
          {t("applications.revokeKey")}
        </MenuItem>
      ) : (
        <MenuItem tone="danger" onSelect={() => setPending({ action: "delete", key })}>
          {t("common.delete")}
        </MenuItem>
      )}
    </Menu>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-label">{t("applications.tabKeys")}</h2>
          <p className="text-sm text-secondary">{t("applications.keysDescription")}</p>
        </div>
        <div className="flex items-center gap-2">
          {revoked > 0 ? (
            <Button variant="secondary" size="sm" icon={<Eraser />} onClick={() => void clearRevoked()} loading={clearing}>
              {t("applications.clearRevoked", { count: revoked })}
            </Button>
          ) : null}
          <Button icon={<Plus />} onClick={() => setCreateOpen(true)}>
            {t("applications.newKey")}
          </Button>
        </div>
      </div>

      {error ? (
        <div className="flex flex-col items-start gap-3">
          <Notice tone="danger">{error}</Notice>
          <Button size="sm" variant="secondary" onClick={load}>
            {t("common.retry")}
          </Button>
        </div>
      ) : loading && keys.length === 0 ? (
        <Skeleton className="h-48" />
      ) : keys.length === 0 ? (
        <EmptyState
          icon={<KeyRound />}
          title={t("applications.noKeys")}
          description={t("applications.noKeysDescription")}
          action={
            <Button icon={<Plus />} onClick={() => setCreateOpen(true)}>
              {t("applications.newKey")}
            </Button>
          }
        />
      ) : (
        <>
          <ul className="flex flex-col gap-3 md:hidden">
            {keys.map((key) => (
              <li key={key.id} className="rounded-lg border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-label">{key.name}</div>
                    <div className="mt-0.5 font-mono text-xs text-secondary">{key.keyPrefix}…</div>
                  </div>
                  {keyMenu(key)}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {key.isActive ? (
                    <Badge variant="success" size="sm" dot>
                      {t("applications.active")}
                    </Badge>
                  ) : (
                    <Badge size="sm" dot>
                      {t("applications.revoked")}
                    </Badge>
                  )}
                  <Badge size="sm">{key.environmentName}</Badge>
                </div>
                <div className="mt-2 text-xs text-secondary tabular-nums">
                  {t("applications.lastUsed")}: {key.lastUsedAt ? formatDateTime(key.lastUsedAt) : "—"} ·{" "}
                  {formatDate(key.createdAt)}
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("applications.keyName")}</TableHead>
              <TableHead>{t("applications.environment")}</TableHead>
              <TableHead>{t("applications.status")}</TableHead>
              <TableHead>{t("applications.lastUsed")}</TableHead>
              <TableHead>{t("applications.createdAt")}</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">{t("common.actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {keys.map((key) => (
              <TableRow key={key.id}>
                <TableCell>
                  <div className="font-medium">{key.name}</div>
                  <div className="font-mono text-xs text-secondary">{key.keyPrefix}…</div>
                </TableCell>
                <TableCell className="text-secondary">{key.environmentName}</TableCell>
                <TableCell>
                  {key.isActive ? (
                    <Badge variant="success" size="sm" dot>
                      {t("applications.active")}
                    </Badge>
                  ) : (
                    <Badge size="sm" dot>
                      {t("applications.revoked")}
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="tabular-nums text-secondary">{key.lastUsedAt ? formatDateTime(key.lastUsedAt) : "—"}</TableCell>
                <TableCell className="tabular-nums text-secondary">{formatDate(key.createdAt)}</TableCell>
                <TableCell>
                  {keyMenu(key)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
          </div>
        </>
      )}

      <CreateKeyDialog open={createOpen} onClose={() => setCreateOpen(false)} environments={environments} base={base} onCreated={load} />

      <ConfirmDialog
        open={pending?.action === "revoke"}
        onClose={() => setPending(null)}
        onConfirm={() => void confirmPending()}
        title={t("applications.revokeKeyTitle", { name: pending?.key.name ?? "" })}
        message={t("applications.revokeKeyMessage")}
        confirmLabel={t("applications.revokeKey")}
        loading={confirming}
      />
      <ConfirmDialog
        open={pending?.action === "delete"}
        onClose={() => setPending(null)}
        onConfirm={() => void confirmPending()}
        title={t("applications.deleteKeyTitle", { name: pending?.key.name ?? "" })}
        message={t("applications.deleteKeyMessage")}
        confirmLabel={t("common.delete")}
        loading={confirming}
      />
      <ConfirmDialog
        open={pending?.action === "regenerate"}
        onClose={() => setPending(null)}
        onConfirm={() => void confirmPending()}
        title={t("applications.regenerateKeyTitle", { name: pending?.key.name ?? "" })}
        message={t("applications.regenerateKeyMessage")}
        confirmLabel={t("applications.regenerateKey")}
        tone="primary"
        loading={confirming}
      />

      <Dialog
        open={revealed !== null}
        onClose={() => setRevealed(null)}
        title={revealed?.title ?? ""}
        size="md"
        footer={<Button onClick={() => setRevealed(null)}>{t("common.close")}</Button>}
      >
        {revealed ? <KeyReveal label={t("applications.newKeyCreated")} value={revealed.key} hint={t("applications.newKeyCreatedHint")} /> : null}
      </Dialog>
    </div>
  );
}

interface CreateKeyDialogProps {
  open: boolean;
  onClose: () => void;
  environments: ApplicationTabProps["environments"];
  base: string;
  onCreated: () => void;
}

/** Create, then show the key once: the server keeps only a hash from here on. */
function CreateKeyDialog({ open, onClose, environments, base, onCreated }: CreateKeyDialogProps) {
  const { t } = useTranslation();
  const [name, setName] = useState(DEFAULT_KEY_NAME);
  const [environmentId, setEnvironmentId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [key, setKey] = useState<string | null>(null);

  function close() {
    setName(DEFAULT_KEY_NAME);
    setEnvironmentId("");
    setError("");
    setKey(null);
    onClose();
  }

  useEffect(() => {
    // Default to the first environment so the usual case is one click.
    if (open && environments.length > 0 && !environments.some((item) => item.id === environmentId)) {
      setEnvironmentId(environments[0].id);
    }
  }, [open, environments, environmentId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const result = await api<{ key: string }>(base, {
        method: "POST",
        body: JSON.stringify({ environmentId, name: name.trim() || DEFAULT_KEY_NAME, scopes: ["ingest"] }),
      });
      setKey(result.key);
      onCreated();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  if (key) {
    return (
      <Dialog
        open={open}
        onClose={close}
        title={t("applications.newKeyCreated")}
        description={t("applications.createdDescription")}
        footer={<Button onClick={close}>{t("common.close")}</Button>}
      >
        <KeyReveal label={t("applications.keyName")} value={key} hint={t("applications.newKeyCreatedHint")} />
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      dismissible={!saving}
      title={t("applications.newKey")}
      description={t("applications.ingestScopeFixed")}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="create-key" loading={saving} disabled={environments.length === 0}>
            {t("common.create")}
          </Button>
        </>
      }
    >
      <form id="create-key" onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
        <Field label={t("applications.keyName")}>
          <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={128} autoFocus />
        </Field>
        <Field label={t("applications.environment")} hint={environments.length === 0 ? t("applications.noEnvironments") : undefined}>
          <Select
            label={t("applications.environment")}
            value={environmentId}
            onChange={setEnvironmentId}
            options={environments.map((item) => ({ value: item.id, label: item.name }))}
            disabled={environments.length === 0}
          />
        </Field>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </form>
    </Dialog>
  );
}
