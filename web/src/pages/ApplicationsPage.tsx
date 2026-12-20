import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, ArrowLeftRight, ChevronRight, Globe, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "../components/ui/Badge";
import { Button, buttonVariants } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { EmptyState } from "../components/ui/EmptyState";
import { Field } from "../components/ui/Field";
import { AppIcon, KeyReveal } from "../components/ui/Identity";
import { Input } from "../components/ui/Input";
import { Notice } from "../components/ui/Notice";
import { PageHeader } from "../components/ui/PageHeader";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { Skeleton } from "../components/ui/Skeleton";
import { useToast } from "../components/ui/Toast";
import { api } from "../lib/api";
import { setCreatedAppAsPreferred, sortAppsForUser } from "../lib/applicationPreferences";
import type { Application } from "../lib/apiTypes";
import { useApplications, useDocumentTitle } from "../lib/hooks";
import { useCurrentUser } from "../lib/useCurrentUser";
import { DEFAULT_KEY_NAME, SLUG_PATTERN, slugify } from "./application/shared";

type Filter = "all" | "mine";

export function ApplicationsPage() {
  const { t } = useTranslation();
  const { user, applications, error, loading, reload } = useApplications();
  const [filter, setFilter] = useState<Filter>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [params, setParams] = useSearchParams();
  useDocumentTitle(t("applications.title"));

  // "New application" from the command palette lands here with ?new=1.
  useEffect(() => {
    if (params.get("new") !== "1") return;
    setCreateOpen(true);
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete("new");
        return next;
      },
      { replace: true },
    );
  }, [params, setParams]);

  const mine = applications.filter((app) => app.ownerUserId === user?.id);
  const visible = sortAppsForUser(filter === "mine" ? mine : applications, user);
  const filterOptions = [
    { value: "all" as const, label: t("applications.allApps", { count: applications.length }) },
    { value: "mine" as const, label: t("applications.myApps", { count: mine.length }) },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("applications.title")}
        description={t("applications.subtitle")}
        actions={
          <Button icon={<Plus />} onClick={() => setCreateOpen(true)}>
            {t("applications.new")}
          </Button>
        }
        toolbar={<SegmentedControl<Filter> label={t("applications.filter")} value={filter} onChange={setFilter} options={filterOptions} />}
      />

      {error ? (
        <div className="flex flex-col items-start gap-3">
          <Notice tone="danger">{error}</Notice>
          <Button size="sm" variant="secondary" onClick={reload}>
            {t("common.retry")}
          </Button>
        </div>
      ) : loading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-[88px]" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<Plus />}
          title={filter === "mine" ? t("applications.noMyApps") : t("applications.empty")}
          description={filter === "mine" ? undefined : t("applications.emptyDescription")}
          action={
            <Button icon={<Plus />} onClick={() => setCreateOpen(true)}>
              {t("applications.new")}
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((application) => {
            const permanent = application.retentionDays <= 0;
            return (
              <li key={application.id}>
                <Link
                  to={`/applications/${application.id}`}
                  className="flex h-full items-center gap-4 rounded-lg border border-border bg-card p-4 transition-colors duration-150 ease-out hover:bg-hover active:bg-pressed"
                >
                  <AppIcon name={application.name} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-base font-semibold text-label">{application.name}</span>
                      {application.isPublic ? (
                        <Badge variant="success" size="sm">
                          <Globe aria-hidden className="size-3" />
                          {t("applications.public")}
                        </Badge>
                      ) : null}
                    </div>
                    <div className="mt-0.5 truncate font-mono text-xs text-secondary">{application.slug}</div>
                    <div className="mt-1 truncate text-xs text-tertiary">
                      {permanent ? t("applications.permanentRetention") : t("applications.retentionDays", { count: application.retentionDays })}
                    </div>
                  </div>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-tertiary" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-fill text-secondary">
            <ArrowLeftRight className="size-[18px]" />
          </span>
          <div className="min-w-0">
            <div className="text-sm font-medium text-label">{t("applications.migrationTitle")}</div>
            <div className="text-xs text-secondary">{t("applications.migrationHint")}</div>
          </div>
        </div>
        <Link to="/migration" className={buttonVariants({ variant: "secondary", size: "sm" })}>
          {t("applications.openMigration")}
          <ArrowRight aria-hidden />
        </Link>
      </div>

      <CreateApplicationDialog open={createOpen} onClose={() => setCreateOpen(false)} onCreated={reload} />
    </div>
  );
}

interface CreateApplicationDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

/** Two steps: name the application, then copy the ingest key that is shown exactly once. */
function CreateApplicationDialog({ open, onClose, onCreated }: CreateApplicationDialogProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const user = useCurrentUser();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<{ id: string; key: string } | null>(null);

  function close() {
    setName("");
    setSlug("");
    setSlugEdited(false);
    setError("");
    setCreated(null);
    onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const application = await api<{ id: string; environmentId: string }>("/api/v1/admin/applications", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), slug }),
      });
      setCreatedAppAsPreferred(user, application.id);
      onCreated();
      try {
        const key = await api<{ key: string }>(`/api/v1/admin/applications/${application.id}/keys`, {
          method: "POST",
          body: JSON.stringify({ environmentId: application.environmentId, name: DEFAULT_KEY_NAME, scopes: ["ingest"] }),
        });
        setCreated({ id: application.id, key: key.key });
      } catch (cause) {
        // The application exists; its key can be created later from the API keys section.
        toast.error(t("applications.keyCreationFailed", { message: cause instanceof Error ? cause.message : t("common.error") }));
        close();
        navigate(`/applications/${application.id}`);
      }
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  if (created) {
    return (
      <Dialog
        open={open}
        onClose={close}
        title={t("applications.createdTitle")}
        description={t("applications.createdDescription")}
        size="md"
        footer={
          <Button onClick={() => navigate(`/applications/${created.id}`)} icon={<ArrowRight />}>
            {t("applications.openApplication")}
          </Button>
        }
      >
        <KeyReveal label={t("applications.newKeyCreated")} value={created.key} hint={t("applications.newKeyCreatedHint")} />
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      dismissible={!saving}
      title={t("applications.new")}
      description={t("applications.newDescription")}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="create-application" loading={saving}>
            {t("common.create")}
          </Button>
        </>
      }
    >
      <form id="create-application" onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
        <Field label={t("applications.name")}>
          <Input
            name="name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (!slugEdited) setSlug(slugify(event.target.value));
            }}
            placeholder="Flight Deck"
            maxLength={128}
            autoComplete="off"
            autoFocus
            required
          />
        </Field>
        <Field label={t("applications.slug")} hint={t("applications.slugHint")}>
          <Input
            name="slug"
            value={slug}
            onChange={(event) => {
              setSlugEdited(true);
              setSlug(event.target.value);
            }}
            placeholder="flight-deck"
            pattern={SLUG_PATTERN}
            maxLength={128}
            autoComplete="off"
            spellCheck={false}
            className="font-mono"
            required
          />
        </Field>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </form>
    </Dialog>
  );
}
