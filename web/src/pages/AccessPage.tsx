import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Ellipsis, KeyRound, LayoutGrid, Pencil, UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Checkbox } from "../components/ui/Checkbox";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { Dialog } from "../components/ui/Dialog";
import { EmptyState } from "../components/ui/EmptyState";
import { Field } from "../components/ui/Field";
import { IconButton } from "../components/ui/IconButton";
import { Avatar } from "../components/ui/Identity";
import { Input, PasswordInput } from "../components/ui/Input";
import { Menu, MenuItem } from "../components/ui/Menu";
import { Notice } from "../components/ui/Notice";
import { PageHeader } from "../components/ui/PageHeader";
import { Select } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { Switch } from "../components/ui/Switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/Table";
import { useToast } from "../components/ui/Toast";
import { api } from "../lib/api";
import type { Role, UserSummary } from "../lib/apiTypes";
import { formatDate, formatNumber } from "../lib/format";
import { useApplications, useDocumentTitle, useRequest } from "../lib/hooks";
import { highestRole } from "../lib/roles";
import { useCurrentUser } from "../lib/useCurrentUser";

const roleLabelKeys = { User: "roles.user", Admin: "roles.admin", "Super Admin": "roles.superAdmin" } as const;

const roleHintKeys = {
  User: "access.roleHintUser",
  Admin: "access.roleHintAdmin",
  "Super Admin": "access.roleHintSuperAdmin",
} as const;

/** Accounts may be created in either of the two interface languages. */
const locales: ReadonlyArray<{ value: "zh-CN" | "en"; label: string }> = [
  { value: "zh-CN", label: "简体中文" },
  { value: "en", label: "English" },
];

type AccountDialog =
  | { kind: "create" }
  | { kind: "edit"; user: UserSummary }
  | { kind: "password"; user: UserSummary }
  | { kind: "applications"; user: UserSummary }
  | { kind: "delete"; user: UserSummary };

export function AccessPage() {
  const { t } = useTranslation();
  const me = useCurrentUser();
  // Only a Super Admin may hand out Admin or Super Admin.
  const canAssignPrivileged = me?.roles.includes("Super Admin") ?? false;
  const { applications } = useApplications();
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [search, setSearch] = useState("");
  const { loading, error, run } = useRequest();
  const [dialog, setDialog] = useState<AccountDialog | null>(null);
  const deletion = useRequest();
  useDocumentTitle(t("access.title"));

  const load = useCallback(() => {
    void run(() => api<UserSummary[]>("/api/v1/admin/users"), setUsers, t("common.error"));
  }, [run, t]);

  useEffect(() => {
    load();
  }, [load]);

  const close = () => setDialog(null);
  const deleting = dialog?.kind === "delete" ? dialog.user : null;
  const term = search.trim().toLowerCase();
  const visible = term
    ? users.filter((user) => user.username.toLowerCase().includes(term) || user.email.toLowerCase().includes(term))
    : users;

  const accountMenu = (user: UserSummary) => {
    const self = user.id === me?.id;
    return (
      <Menu trigger={<IconButton label={t("common.actions")} icon={<Ellipsis />} tooltip={false} />}>
        <MenuItem onSelect={() => setDialog({ kind: "edit", user })}>
          <Pencil />
          {t("access.editUser")}
        </MenuItem>
        <MenuItem onSelect={() => setDialog({ kind: "password", user })}>
          <KeyRound />
          {t("access.resetPassword")}
        </MenuItem>
        <MenuItem onSelect={() => setDialog({ kind: "applications", user })}>
          <LayoutGrid />
          {t("access.assignApplications")}
        </MenuItem>
        <MenuItem tone="danger" disabled={self} onSelect={() => setDialog({ kind: "delete", user })}>
          {t("common.delete")}
        </MenuItem>
      </Menu>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("access.title")}
        description={t("access.subtitle", { count: users.length })}
        actions={
          <Button icon={<UserPlus />} onClick={() => setDialog({ kind: "create" })}>
            {t("access.new")}
          </Button>
        }
        toolbar={
          <Input
            type="text"
            aria-label={t("common.search")}
            placeholder={t("access.searchPlaceholder")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            autoComplete="off"
            className="w-full sm:w-72"
          />
        }
      />

      {error ? (
        <div className="flex flex-col items-start gap-3">
          <Notice tone="danger">{error}</Notice>
          <Button size="sm" variant="secondary" onClick={load}>
            {t("common.retry")}
          </Button>
        </div>
      ) : loading && users.length === 0 ? (
        <Skeleton className="h-64" />
      ) : visible.length === 0 ? (
        <EmptyState icon={<UserPlus />} title={users.length === 0 ? t("access.empty") : t("access.noMatches")} />
      ) : (
        <>
          <ul className="flex flex-col gap-3 md:hidden">
            {visible.map((user) => {
              const role = highestRole(user.roles);
              const self = user.id === me?.id;
              return (
                <li key={user.id} className="rounded-lg border border-border bg-card p-4">
                  <div className="flex items-start gap-3">
                    <Avatar name={user.username} className="size-9" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-medium text-label">{user.username}</span>
                        {self ? <Badge size="sm">{t("access.you")}</Badge> : null}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-secondary">{user.email}</div>
                    </div>
                    {accountMenu(user)}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-separator pt-3">
                    <Badge variant={role === "User" ? "neutral" : "accent"}>{t(roleLabelKeys[role])}</Badge>
                    <Badge size="sm" variant={user.active ? "success" : "neutral"} dot>
                      {user.active ? t("access.active") : t("access.inactive")}
                    </Badge>
                    <span className="ml-auto text-xs text-secondary tabular-nums">
                      {role === "Super Admin"
                        ? t("access.allApplications")
                        : `${t("access.applications")}: ${formatNumber(user.assignedAppCount)}`}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("access.username")}</TableHead>
              <TableHead className="hidden md:table-cell">{t("access.email")}</TableHead>
              <TableHead>{t("access.role")}</TableHead>
              <TableHead className="hidden sm:table-cell">{t("access.applications")}</TableHead>
              <TableHead>{t("access.status")}</TableHead>
              <TableHead className="hidden lg:table-cell">{t("applications.createdAt")}</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">{t("common.actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((user) => {
              const role = highestRole(user.roles);
              const self = user.id === me?.id;
              return (
                <TableRow key={user.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar name={user.username} className="size-8" />
                      <span className="font-medium">{user.username}</span>
                      {self ? <Badge size="sm">{t("access.you")}</Badge> : null}
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-secondary md:table-cell">{user.email}</TableCell>
                  <TableCell>
                    <Badge variant={role === "User" ? "neutral" : "accent"}>{t(roleLabelKeys[role])}</Badge>
                  </TableCell>
                  <TableCell className="hidden tabular-nums text-secondary sm:table-cell">
                    {role === "Super Admin" ? t("access.allApplications") : formatNumber(user.assignedAppCount)}
                  </TableCell>
                  <TableCell>
                    <Badge size="sm" variant={user.active ? "success" : "neutral"} dot>
                      {user.active ? t("access.active") : t("access.inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap tabular-nums text-secondary lg:table-cell">{formatDate(user.createdAt)}</TableCell>
                  <TableCell>
                    {accountMenu(user)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
          </div>
        </>
      )}

      {dialog?.kind === "create" ? (
        <CreateUserDialog
          applications={applications}
          canAssignPrivileged={canAssignPrivileged}
          onClose={close}
          onSaved={load}
        />
      ) : null}
      {dialog?.kind === "edit" ? (
        <EditUserDialog user={dialog.user} canAssignPrivileged={canAssignPrivileged} onClose={close} onSaved={load} />
      ) : null}
      {dialog?.kind === "password" ? <ResetPasswordDialog user={dialog.user} onClose={close} /> : null}
      {dialog?.kind === "applications" ? (
        <AssignApplicationsDialog user={dialog.user} applications={applications} onClose={close} onSaved={load} />
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        onClose={close}
        onConfirm={() =>
          void deletion.run(
            () => api(`/api/v1/admin/users/${encodeURIComponent(deleting?.id ?? "")}`, { method: "DELETE" }),
            () => {
              setDialog(null);
              load();
            },
            t("common.error"),
          )
        }
        title={t("access.deleteTitle", { name: deleting?.username ?? "" })}
        message={
          <>
            {t("access.deleteConfirm")}
            {deletion.error ? <span className="mt-2 block text-danger">{deletion.error}</span> : null}
          </>
        }
        confirmLabel={t("common.delete")}
        loading={deletion.loading}
      />
    </div>
  );
}

interface CreateUserDialogProps {
  applications: ReturnType<typeof useApplications>["applications"];
  canAssignPrivileged: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const selectableRoles: ReadonlyArray<Role> = ["User", "Admin", "Super Admin"];

function CreateUserDialog({ applications, canAssignPrivileged, onClose, onSaved }: CreateUserDialogProps) {
  const { t, i18n } = useTranslation();
  const [role, setRole] = useState<Role>("User");
  const [locale, setLocale] = useState<"zh-CN" | "en">(() => (i18n.language.toLowerCase().startsWith("zh") ? "zh-CN" : "en"));
  const [applicationIds, setApplicationIds] = useState<ReadonlySet<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // A Super Admin reaches every application; the per-application list does not apply.
  const needsApplications = role !== "Super Admin";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      await api("/api/v1/admin/users", {
        method: "POST",
        body: JSON.stringify({
          email: String(form.get("email") ?? "").trim(),
          username: String(form.get("username") ?? "").trim(),
          password: form.get("password"),
          locale,
          role,
          applicationIds: needsApplications ? [...applicationIds] : [],
        }),
      });
      onClose();
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  const roleOptions = selectableRoles
    .filter((item) => item !== "Super Admin" || canAssignPrivileged)
    .map((item) => ({ value: item, label: t(roleLabelKeys[item]) }));

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!saving}
      size="md"
      title={t("access.new")}
      description={t("access.newDescription")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="create-user" loading={saving}>
            {t("common.create")}
          </Button>
        </>
      }
    >
      <form id="create-user" onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
        <Field label={t("access.username")}>
          <Input name="username" autoComplete="off" maxLength={64} autoFocus required />
        </Field>
        <Field label={t("access.email")}>
          <Input name="email" type="email" autoComplete="off" maxLength={254} required />
        </Field>
        <Field label={t("access.password")} hint={t("access.passwordHint")}>
          <PasswordInput name="password" autoComplete="new-password" minLength={15} maxLength={128} required />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label={t("access.role")}
            hint={
              canAssignPrivileged
                ? t(roleHintKeys[role])
                : `${t(roleHintKeys[role])} ${t("access.roleRestricted")}`
            }
          >
            <Select<Role> label={t("access.role")} value={role} onChange={setRole} options={roleOptions} />
          </Field>
          <Field label={t("access.language")}>
            <Select<"zh-CN" | "en"> label={t("access.language")} value={locale} onChange={setLocale} options={locales} />
          </Field>
        </div>
        {needsApplications ? <ApplicationChecklist applications={applications} selected={applicationIds} onChange={setApplicationIds} /> : null}
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </form>
    </Dialog>
  );
}

function ApplicationChecklist({
  applications,
  selected,
  onChange,
}: {
  applications: CreateUserDialogProps["applications"];
  selected: ReadonlySet<string>;
  onChange: (next: ReadonlySet<string>) => void;
}) {
  const { t } = useTranslation();

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(next);
  };

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-xs font-medium text-secondary">{t("access.applications")}</legend>
      {applications.length === 0 ? (
        <p className="text-xs text-tertiary">{t("access.noApplications")}</p>
      ) : (
        <div className="flex max-h-48 flex-col gap-1 overflow-y-auto rounded-lg border border-border p-2">
          {applications.map((application) => (
            <label key={application.id} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-sm text-label transition-colors duration-150 ease-out hover:bg-hover">
              <Checkbox label={application.name} checked={selected.has(application.id)} onCheckedChange={() => toggle(application.id)} />
              <span className="truncate">{application.name}</span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}

interface EditUserDialogProps {
  user: UserSummary;
  canAssignPrivileged: boolean;
  onClose: () => void;
  onSaved: () => void;
}

function EditUserDialog({ user, canAssignPrivileged, onClose, onSaved }: EditUserDialogProps) {
  const { t } = useTranslation();
  const [email, setEmail] = useState(user.email);
  const [username, setUsername] = useState(user.username);
  const [role, setRole] = useState<Role>(highestRole(user.roles));
  const [active, setActive] = useState(user.active);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const dirty = email !== user.email || username !== user.username || active !== user.active || (canAssignPrivileged && role !== highestRole(user.roles));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await api(`/api/v1/admin/users/${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          email: email.trim(),
          username: username.trim(),
          active,
          ...(canAssignPrivileged ? { role } : {}),
        }),
      });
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
      open
      onClose={onClose}
      dismissible={!saving}
      title={`${t("access.editUser")} · ${user.username}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="edit-user" loading={saving} disabled={!dirty}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <form id="edit-user" onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
        <Field label={t("access.username")}>
          <Input value={username} onChange={(event) => setUsername(event.target.value)} maxLength={64} required />
        </Field>
        <Field label={t("access.email")}>
          <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required />
        </Field>
        {canAssignPrivileged ? (
          <Field label={t("access.role")}>
            <Select<Role> label={t("access.role")} value={role} onChange={setRole} options={selectableRoles.map((item) => ({ value: item, label: t(roleLabelKeys[item]) }))} />
          </Field>
        ) : null}
        <Field label={t("access.active")} hint={t("access.activeHint")}>
          <Switch label={t("access.active")} checked={active} onCheckedChange={setActive} />
        </Field>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </form>
    </Dialog>
  );
}

function ResetPasswordDialog({ user, onClose }: { user: UserSummary; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      await api(`/api/v1/admin/users/${encodeURIComponent(user.id)}/password`, {
        method: "POST",
        body: JSON.stringify({ newPassword: form.get("password") }),
      });
      toast.success(t("access.passwordReset", { name: user.username }));
      onClose();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!saving}
      title={t("access.resetPassword")}
      description={t("access.resetPasswordDescription", { name: user.username })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="reset-password" loading={saving}>
            {t("access.resetPassword")}
          </Button>
        </>
      }
    >
      <form id="reset-password" onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
        <Field label={t("access.newPassword")} hint={t("access.passwordHint")}>
          <PasswordInput name="password" autoComplete="new-password" minLength={15} maxLength={128} autoFocus required />
        </Field>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </form>
    </Dialog>
  );
}

interface AssignApplicationsDialogProps {
  user: UserSummary;
  applications: CreateUserDialogProps["applications"];
  onClose: () => void;
  onSaved: () => void;
}

function AssignApplicationsDialog({ user, applications, onClose, onSaved }: AssignApplicationsDialogProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const { loading, error, run } = useRequest();

  useEffect(() => {
    void run(
      () => api<string[]>(`/api/v1/admin/users/${encodeURIComponent(user.id)}/applications`),
      (ids) => setSelected(new Set(ids)),
      t("common.error"),
    );
  }, [user.id, run, t]);

  async function save() {
    setSaving(true);
    setSaveError("");
    try {
      await api(`/api/v1/admin/users/${encodeURIComponent(user.id)}/applications`, {
        method: "PUT",
        body: JSON.stringify({ applicationIds: [...selected], role: "Manager" }),
      });
      onClose();
      onSaved();
    } catch (cause) {
      setSaveError(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!saving || loading}
      title={t("access.assignApplications")}
      description={t("access.assignDescription", { name: user.username })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button onClick={() => void save()} loading={saving} disabled={loading}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      {loading ? (
        <Skeleton className="h-32" />
      ) : error ? (
        <Notice tone="danger">{error}</Notice>
      ) : (
        <>
          <ApplicationChecklist applications={applications} selected={selected} onChange={setSelected} />
          <p className="mt-3 text-xs text-tertiary">{t("access.assignRoleHint")}</p>
          {saveError ? <Notice tone="danger" className="mt-3">{saveError}</Notice> : null}
        </>
      )}
    </Dialog>
  );
}
