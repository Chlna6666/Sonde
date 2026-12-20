import { useState } from "react";
import { ArchiveRestore, Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../components/ui/Button";
import { Card, CardContent, CardFooter, CardHeader } from "../components/ui/Card";
import { DescriptionList } from "../components/ui/DescriptionList";
import { Dialog } from "../components/ui/Dialog";
import { Field } from "../components/ui/Field";
import { FilePicker } from "../components/ui/FilePicker";
import { Input } from "../components/ui/Input";
import { Notice } from "../components/ui/Notice";
import { PageHeader } from "../components/ui/PageHeader";
import { api } from "../lib/api";
import { BackupManifestError, readBackupManifest } from "../lib/backupManifest";
import type { BackupManifest, RestoreResponse } from "../lib/apiTypes";
import { downloadUrl } from "../lib/download";
import { formatBytes, formatDateTime, formatNumber } from "../lib/format";
import { useDocumentTitle } from "../lib/hooks";

export function BackupPage() {
  const { t } = useTranslation();
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [restoreFile, setRestoreFile] = useState<Blob | null>(null);
  const [manifest, setManifest] = useState<BackupManifest | null>(null);
  const [manifestError, setManifestError] = useState<BackupManifestError | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState("");
  const [restoredCount, setRestoredCount] = useState<number | null>(null);
  useDocumentTitle(t("backup.title"));

  const restoreWord = "RESTORE";
  const restoreConfirmed = confirmText.trim().toUpperCase() === restoreWord;

  // The server streams the file; the navigation itself carries the session cookie.
  const exportBackup = () => downloadUrl("/api/v1/admin/system/backup");

  async function chooseFile(chosen: File) {
    setFile({ name: chosen.name, size: chosen.size });
    setRestoreFile(null);
    setManifest(null);
    setManifestError(null);
    setRestoreError("");
    setRestoredCount(null);
    try {
      setManifest(await readBackupManifest(chosen));
      setRestoreFile(chosen);
    } catch (cause) {
      setManifestError(cause instanceof BackupManifestError ? cause : new BackupManifestError("no_manifest"));
    }
  }

  async function restore() {
    if (!restoreFile) return;
    setRestoring(true);
    setRestoreError("");
    try {
      // Archives omit TOTP secrets; the server requires explicit consent before it turns 2FA off.
      const query = manifest && !manifest.totpSecretsIncluded ? "?acknowledgeTotpReset=true" : "";
      const result = await api<RestoreResponse>(`/api/v1/admin/system/restore${query}`, {
        method: "POST",
        headers: { "content-type": "application/x-ndjson" },
        body: restoreFile,
      });
      setConfirmOpen(false);
      setRestoredCount(result.restoredRecords);
      // Every session is replaced by the restored ones; return to sign-in.
      window.setTimeout(() => window.location.assign("/login"), 1200);
    } catch (cause) {
      setRestoreError(cause instanceof Error && cause.message ? cause.message : t("backup.restoreFailed"));
    } finally {
      setRestoring(false);
    }
  }

  const exportIncludes = [t("backup.includesTelemetry"), t("backup.includesAccounts"), t("backup.includesSettings")];
  const manifestErrorMessage =
    manifestError?.code === "empty"
      ? t("backup.fileEmpty")
      : manifestError?.code === "no_manifest"
        ? t("backup.noManifestLine")
        : manifestError?.code === "unsupported"
          ? t("backup.unsupportedFormat", { type: manifestError.found.type, version: manifestError.found.version })
          : manifestError
            ? t("backup.notSondeBackup")
            : "";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("backup.title")} description={t("backup.subtitle")} />

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title={t("backup.exportTitle")} description={t("backup.exportDescription")} />
          <CardContent className="pt-4">
            <ul className="flex flex-col gap-2 text-sm text-secondary">
              {exportIncludes.map((item) => (
                <li key={item} className="flex gap-2">
                  <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-tertiary" />
                  {item}
                </li>
              ))}
            </ul>
          </CardContent>
          <CardFooter>
            <span className="text-xs text-tertiary">{t("backup.exportHint")}</span>
            <Button icon={<Download />} onClick={exportBackup}>
              {t("backup.download")}
            </Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader title={t("backup.restoreTitle")} description={t("backup.restoreDescription")} />
          <CardContent className="flex flex-col gap-4 pt-4">
            <FilePicker
              label={t("backup.chooseFile")}
              hint={t("backup.fileHint")}
              accept=".ndjson,.jsonl,application/x-ndjson"
              file={file}
              onFile={(chosen) => void chooseFile(chosen)}
            />

            {manifestErrorMessage ? <Notice tone="danger">{manifestErrorMessage}</Notice> : null}

            {manifest ? (
              <>
                <DescriptionList
                  items={[
                    { label: t("backup.exportedAt"), value: formatDateTime(manifest.exportedAt) },
                    { label: t("backup.sourceVersion"), value: manifest.serverVersion },
                    { label: t("backup.format"), value: `${t("backup.formatNdjson")} ${manifest.formatVersion}` },
                    { label: t("backup.fileSize"), value: file ? formatBytes(file.size) : "" },
                  ]}
                />
                <Notice tone="warning">
                  {manifest.containsSecrets ? t("backup.containsSecrets") : t("backup.noSecrets")}
                </Notice>
                {!manifest.totpSecretsIncluded ? <Notice tone="warning">{t("backup.noTotpSecrets")}</Notice> : null}
              </>
            ) : null}

            {restoreError ? <Notice tone="danger">{restoreError}</Notice> : null}
            {restoredCount !== null ? (
              <Notice tone="info">{t("backup.restoreSuccess", { count: restoredCount })}</Notice>
            ) : null}
          </CardContent>
          <CardFooter>
            <span className="text-xs text-tertiary">{t("backup.restoreHint")}</span>
            <Button
              variant="danger"
              icon={<ArchiveRestore />}
              disabled={!restoreFile}
              onClick={() => {
                setConfirmText("");
                setRestoreError("");
                setConfirmOpen(true);
              }}
            >
              {t("backup.restore")}
            </Button>
          </CardFooter>
        </Card>
      </div>

      <Dialog
        open={confirmOpen}
        onClose={() => {
          if (!restoring) setConfirmOpen(false);
        }}
        role="alertdialog"
        dismissible={!restoring}
        title={t("backup.confirmTitle")}
        description={t("backup.confirmRestore")}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={restoring}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              onClick={() => void restore()}
              loading={restoring}
              disabled={!restoreConfirmed}
            >
              {t("backup.restore")}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {manifest && !manifest.totpSecretsIncluded ? <Notice tone="warning">{t("backup.noTotpSecrets")}</Notice> : null}
          <Field label={t("backup.restoreConfirmLabel", { word: restoreWord })}>
            <Input
              value={confirmText}
              onChange={(event) => setConfirmText(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              autoFocus
              className="font-mono uppercase tracking-widest"
            />
          </Field>
          {restoreError ? <Notice tone="danger">{restoreError}</Notice> : null}
        </div>
      </Dialog>
    </div>
  );
}
