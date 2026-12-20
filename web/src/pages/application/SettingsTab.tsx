import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardFooter, CardHeader } from "../../components/ui/Card";
import { Dialog } from "../../components/ui/Dialog";
import { Field } from "../../components/ui/Field";
import { Input } from "../../components/ui/Input";
import { Notice } from "../../components/ui/Notice";
import { Select } from "../../components/ui/Select";
import { useToast } from "../../components/ui/Toast";
import { api } from "../../lib/api";
import { useRequest } from "../../lib/hooks";
import { applicationPath, retentionOptions, SLUG_PATTERN, updateApplication, type ApplicationTabProps } from "./shared";

export function SettingsTab({ application, onUpdated }: ApplicationTabProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [name, setName] = useState(application.name);
  const [slug, setSlug] = useState(application.slug);
  const [retentionDays, setRetentionDays] = useState<number>(application.retentionDays);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);

  const dirty = name !== application.name || slug !== application.slug || retentionDays !== application.retentionDays;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await updateApplication(application, {
        name: name.trim(),
        slug,
        retentionDays,
        isPublic: application.isPublic ?? false,
        description: application.description ?? null,
        githubUrl: application.githubUrl ?? null,
        websiteUrl: application.websiteUrl ?? null,
        customHeader: application.customHeader ?? null,
      });
      toast.success(t("applications.saved"));
      onUpdated();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={(event) => void save(event)}>
        <Card>
          <CardHeader title={t("applications.tabSettings")} description={t("applications.settingsDescription")} />
          <CardContent className="flex flex-col gap-5 pt-4">
            <Field label={t("applications.name")}>
              <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={128} required />
            </Field>
            <Field label={t("applications.slug")} hint={t("applications.slugHint")}>
              <Input
                value={slug}
                onChange={(event) => setSlug(event.target.value)}
                pattern={SLUG_PATTERN}
                maxLength={128}
                autoComplete="off"
                spellCheck={false}
                className="font-mono"
                required
              />
            </Field>
            <Field label={t("applications.retention")} hint={t("applications.retentionHint")}>
              <Select<number>
                label={t("applications.retention")}
                value={retentionDays}
                onChange={setRetentionDays}
                placeholder={retentionDays > 0 ? String(retentionDays) : t("applications.permanentRetention")}
                options={retentionOptions.map((option) => ({ value: option.value, label: t(option.labelKey) }))}
              />
            </Field>
            {error ? <Notice tone="danger">{error}</Notice> : null}
          </CardContent>
          <CardFooter>
            <span className="text-xs text-tertiary">{t("applications.publicFooterHint")}</span>
            <Button type="submit" loading={saving} disabled={!dirty}>
              {t("common.save")}
            </Button>
          </CardFooter>
        </Card>
      </form>

      <Card>
        <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="text-sm font-medium text-label">{t("applications.migrationTitle")}</div>
            <p className="text-xs text-secondary">{t("applications.exportImportHint")}</p>
          </div>
          <Link to={`/migration?applicationId=${encodeURIComponent(application.id)}`} className="shrink-0 text-sm text-accent hover:underline">
            {t("applications.openMigration")}
            <ArrowRight aria-hidden className="ml-1 inline size-4 align-[-3px]" />
          </Link>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="text-sm font-medium text-label">{t("applications.deleteApp")}</div>
            <p className="text-xs text-secondary">{t("applications.dangerZoneDesc")}</p>
          </div>
          <Button variant="dangerPlain" icon={<Trash2 />} onClick={() => setDeleteOpen(true)} className="shrink-0">
            {t("applications.deleteApp")}
          </Button>
        </CardContent>
      </Card>

      <DeleteApplicationDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        application={application}
      />
    </div>
  );
}

interface DeleteApplicationDialogProps {
  open: boolean;
  onClose: () => void;
  application: ApplicationTabProps["application"];
}

/** Deleting an application erases all of its telemetry. The name must be typed to enable the action. */
function DeleteApplicationDialog({ open, onClose, application }: DeleteApplicationDialogProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const [confirmation, setConfirmation] = useState("");
  const deletion = useRequest();
  const busy = deletion.loading;

  useEffect(() => {
    if (open) return;
    setConfirmation("");
    deletion.reset();
  }, [open, deletion.reset]);

  function remove() {
    void deletion.run(
      () => api<{ ok: boolean }>(applicationPath(application.id), { method: "DELETE" }),
      () => {
        onClose();
        toast.success(t("applications.deleted", { name: application.name }));
        // Replace the history entry so Back cannot reopen a page for a deleted application.
        navigate("/applications", { replace: true });
      },
      t("common.error"),
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!busy}
      role="alertdialog"
      title={t("applications.deleteApp")}
      description={t("applications.deleteAppDescription", { name: application.name })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button variant="danger" onClick={remove} loading={busy} disabled={confirmation.trim() !== application.name}>
            {t("applications.deleteApp")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label={t("applications.deleteConfirmLabel", { name: application.name })}>
          <Input
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            autoFocus
          />
        </Field>
        {deletion.error ? <Notice tone="danger">{deletion.error}</Notice> : null}
      </div>
    </Dialog>
  );
}
