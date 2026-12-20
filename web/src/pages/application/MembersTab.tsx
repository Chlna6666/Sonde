import { useCallback, useEffect, useState } from "react";
import { UserPlus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Dialog } from "../../components/ui/Dialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { Field } from "../../components/ui/Field";
import { IconButton } from "../../components/ui/IconButton";
import { Avatar } from "../../components/ui/Identity";
import { Notice } from "../../components/ui/Notice";
import { Select } from "../../components/ui/Select";
import { Skeleton } from "../../components/ui/Skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/Table";
import { useToast } from "../../components/ui/Toast";
import { api } from "../../lib/api";
import type { AppMember, AppRole, UserSummary } from "../../lib/apiTypes";
import { formatDate } from "../../lib/format";
import { useRequest } from "../../lib/hooks";
import { applicationPath, type ApplicationTabProps } from "./shared";

const roleOrder: readonly AppRole[] = ["Manager", "Analyst", "Viewer"];

export function MembersTab({ application }: ApplicationTabProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [members, setMembers] = useState<AppMember[]>([]);
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [canLookupUsers, setCanLookupUsers] = useState(true);
  const { loading, error, run } = useRequest();
  const [addOpen, setAddOpen] = useState(false);
  const [removing, setRemoving] = useState<AppMember | null>(null);
  const [removingBusy, setRemovingBusy] = useState(false);

  const base = `${applicationPath(application.id)}/members`;

  const load = useCallback(() => {
    void run(() => api<AppMember[]>(base), setMembers, t("common.error"));
  }, [base, run, t]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let active = true;
    // Only administrators can list every account; a member without that right adds by username instead.
    api<UserSummary[]>("/api/v1/admin/users")
      .then((items) => {
        if (!active) return;
        setUsers(items);
        setCanLookupUsers(true);
      })
      .catch(() => {
        if (active) setCanLookupUsers(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function remove() {
    if (!removing) return;
    setRemovingBusy(true);
    try {
      await api(`${base}/${encodeURIComponent(removing.userId)}`, { method: "DELETE" });
      setRemoving(null);
      load();
    } catch (cause) {
      toast.error(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setRemovingBusy(false);
    }
  }

  const roleLabel = (role: AppRole) => t(`applications.role.${role}`);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-label">{t("applications.tabMembers")}</h2>
          <p className="text-sm text-secondary">{t("applications.membersDescription")}</p>
        </div>
        <Button icon={<UserPlus />} onClick={() => setAddOpen(true)}>
          {t("applications.grantMember")}
        </Button>
      </div>

      {error ? (
        <div className="flex flex-col items-start gap-3">
          <Notice tone="danger">{error}</Notice>
          <Button size="sm" variant="secondary" onClick={load}>
            {t("common.retry")}
          </Button>
        </div>
      ) : loading && members.length === 0 ? (
        <Skeleton className="h-40" />
      ) : members.length === 0 ? (
        <EmptyState icon={<UserPlus />} title={t("applications.noMembers")} description={t("applications.noMembersDescription")} />
      ) : (
        <>
          <ul className="flex flex-col gap-3 md:hidden">
            {members.map((member) => (
              <li key={member.userId} className="rounded-lg border border-border bg-card p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={member.username} className="size-9" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-label">{member.username}</div>
                    <div className="truncate text-xs text-secondary">{member.email}</div>
                  </div>
                  <IconButton
                    label={t("applications.removeMember")}
                    icon={<X />}
                    onClick={() => setRemoving(member)}
                  />
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-separator pt-3">
                  <Badge>{roleOrder.includes(member.role as AppRole) ? roleLabel(member.role as AppRole) : member.role}</Badge>
                  <span className="text-xs text-secondary tabular-nums">{formatDate(member.grantedAt)}</span>
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("applications.member")}</TableHead>
              <TableHead>{t("access.email")}</TableHead>
              <TableHead>{t("applications.memberRole")}</TableHead>
              <TableHead>{t("applications.grantedAt")}</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">{t("common.actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member) => (
              <TableRow key={member.userId}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar name={member.username} className="size-7" />
                    <span className="font-medium">{member.username}</span>
                  </div>
                </TableCell>
                <TableCell className="text-secondary">{member.email}</TableCell>
                <TableCell>
                  <Badge>{roleOrder.includes(member.role as AppRole) ? roleLabel(member.role as AppRole) : member.role}</Badge>
                </TableCell>
                <TableCell className="tabular-nums text-secondary">{formatDate(member.grantedAt)}</TableCell>
                <TableCell>
                  <IconButton
                    label={t("applications.removeMember")}
                    icon={<X />}
                    onClick={() => setRemoving(member)}
                    className="ml-auto"
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
          </div>
        </>
      )}

      <AddMemberDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        users={users}
        canLookupUsers={canLookupUsers}
        members={members}
        base={base}
        onAdded={load}
      />

      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => void remove()}
        title={t("applications.removeMemberTitle", { name: removing?.username ?? "" })}
        message={t("applications.removeMemberMessage")}
        confirmLabel={t("applications.removeMember")}
        loading={removingBusy}
      />
    </div>
  );
}

interface AddMemberDialogProps {
  open: boolean;
  onClose: () => void;
  users: UserSummary[];
  canLookupUsers: boolean;
  members: AppMember[];
  base: string;
  onAdded: () => void;
}

function AddMemberDialog({ open, onClose, users, canLookupUsers, members, base, onAdded }: AddMemberDialogProps) {
  const { t } = useTranslation();
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState<AppRole>("Viewer");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const candidates = users.filter((user) => !members.some((member) => member.userId === user.id));
  const roleOptions = roleOrder.map((item) => ({ value: item, label: t(`applications.role.${item}`) }));

  function close() {
    setUserId("");
    setRole("Viewer");
    setError("");
    onClose();
  }

  async function submit() {
    if (!userId) return;
    setSaving(true);
    setError("");
    try {
      await api(base, { method: "POST", body: JSON.stringify({ userId, role }) });
      close();
      onAdded();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      dismissible={!saving}
      title={t("applications.grantMember")}
      description={t("applications.grantMemberDescription")}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button onClick={() => void submit()} loading={saving} disabled={!userId}>
            {t("applications.grantMember")}
          </Button>
        </>
      }
    >
      {!canLookupUsers ? <Notice tone="warning">{t("applications.memberLookupDenied")}</Notice> : null}
      {canLookupUsers && candidates.length === 0 ? <Notice tone="info">{t("applications.noCandidates")}</Notice> : null}
      <div className="mt-4 flex flex-col gap-5">
        <Field label={t("access.username")}>
          <Select
            label={t("access.username")}
            value={userId}
            onChange={setUserId}
            placeholder={t("applications.selectMember")}
            options={candidates.map((user) => ({ value: user.id, label: `${user.username} (${user.email})` }))}
          />
        </Field>
        <Field label={t("applications.memberRole")} hint={t("applications.memberRoleHint")}>
          <Select label={t("applications.memberRole")} value={role} onChange={setRole} options={roleOptions} />
        </Field>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </div>
    </Dialog>
  );
}
