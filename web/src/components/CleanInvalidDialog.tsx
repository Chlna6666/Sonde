import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../lib/api";
import type { CleanInvalidPreview } from "../lib/apiTypes";
import { formatNumber } from "../lib/format";
import { useRequest } from "../lib/hooks";
import { Button } from "./ui/Button";
import { DescriptionList } from "./ui/DescriptionList";
import { Dialog } from "./ui/Dialog";
import { Notice } from "./ui/Notice";
import { Skeleton } from "./ui/Skeleton";
import { useToast } from "./ui/Toast";

export interface CleanInvalidDialogProps {
  open: boolean;
  onClose: () => void;
  /** Scope the cleanup to one application; omitted means every application the user can see. */
  applicationId?: string;
}

/** Preview, then delete: records that failed validation and were never searchable. */
export function CleanInvalidDialog({ open, onClose, applicationId }: CleanInvalidDialogProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [preview, setPreview] = useState<CleanInvalidPreview | null>(null);
  const [cleaning, setCleaning] = useState(false);
  const [cleanError, setCleanError] = useState("");
  const { loading, error, run, reset } = useRequest();

  const loadPreview = useCallback(() => {
    setPreview(null);
    void run(
      () =>
        api<CleanInvalidPreview>("/api/v1/admin/explorer/clean-invalid/preview", {
          method: "POST",
          body: JSON.stringify(applicationId ? { applicationId } : {}),
        }),
      setPreview,
      t("common.error"),
    );
  }, [applicationId, run, t]);

  useEffect(() => {
    if (!open) return;
    setCleanError("");
    setCleaning(false);
    loadPreview();
    return reset;
  }, [open, loadPreview, reset]);

  async function clean() {
    if (!preview || preview.totalInvalid === 0) return;
    setCleaning(true);
    setCleanError("");
    try {
      const result = await api<{ totalDeleted: number }>("/api/v1/admin/explorer/clean-invalid", {
        method: "POST",
        body: JSON.stringify(applicationId ? { applicationId } : {}),
      });
      toast.success(t("clean.deleted", { count: result.totalDeleted }));
      onClose();
    } catch (cause) {
      setCleanError(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setCleaning(false);
    }
  }

  const total = preview?.totalInvalid ?? 0;
  // Sample kinds are the five record tables the server inspects; anything else is shown raw.
  const kindLabels: Record<string, string> = {
    events: t("clean.events"),
    dimensions: t("clean.dimensions"),
    metrics: t("clean.metrics"),
    logs: t("clean.logs"),
    devices: t("clean.devices"),
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!cleaning}
      role="alertdialog"
      title={t("clean.title")}
      description={t("clean.description")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={cleaning}>
            {t("common.cancel")}
          </Button>
          <Button variant="danger" onClick={() => void clean()} loading={cleaning} disabled={!preview || total === 0}>
            {t("clean.deleteButton", { count: total })}
          </Button>
        </>
      }
    >
      {loading && !preview ? (
        <Skeleton className="h-44" />
      ) : error ? (
        <div className="flex flex-col gap-3">
          <Notice tone="danger">{error}</Notice>
          <Button size="sm" variant="secondary" onClick={loadPreview}>
            {t("common.retry")}
          </Button>
        </div>
      ) : preview ? (
        <div className="flex flex-col gap-4">
          {total === 0 ? (
            <p className="text-sm text-secondary">{t("clean.nothing")}</p>
          ) : (
            <>
              <DescriptionList
                items={[
                  { label: t("clean.events"), value: formatNumber(preview.invalidEvents) },
                  { label: t("clean.dimensions"), value: formatNumber(preview.invalidDimensions) },
                  { label: t("clean.metrics"), value: formatNumber(preview.invalidMetrics) },
                  { label: t("clean.logs"), value: formatNumber(preview.invalidLogs) },
                  { label: t("clean.devices"), value: formatNumber(preview.invalidDevices) },
                  { label: t("clean.total"), value: formatNumber(total) },
                ]}
              />
              {preview.samples.length > 0 ? (
                <div>
                  <h3 className="text-xs font-medium text-secondary">{t("clean.samples")}</h3>
                  <ul className="mt-2 flex flex-col gap-3">
                    {preview.samples.slice(0, 5).map((sample) => (
                      <li key={`${sample.kind}-${sample.id}`} className="min-w-0 text-xs">
                        <div className="font-medium text-label">
                          {kindLabels[sample.kind] ?? sample.kind}
                          <span className="ml-2 break-all font-mono font-normal text-secondary">{sample.id}</span>
                        </div>
                        <div className="break-words text-secondary">{sample.detail ? `${sample.reason} — ${sample.detail}` : sample.reason}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          )}
          {cleanError ? <Notice tone="danger">{cleanError}</Notice> : null}
        </div>
      ) : null}
    </Dialog>
  );
}
