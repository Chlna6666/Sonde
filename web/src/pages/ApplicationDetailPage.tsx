import { ExternalLink } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button, buttonVariants } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { Notice } from "../components/ui/Notice";
import { PageHeader } from "../components/ui/PageHeader";
import { Skeleton } from "../components/ui/Skeleton";
import { Tabs } from "../components/ui/Tabs";
import { useApplications, useDocumentTitle, useEnvironments } from "../lib/hooks";
import { ApplicationOverviewTab } from "./application/OverviewTab";
import { IntegrationTab } from "./application/IntegrationTab";
import { KeysTab } from "./application/KeysTab";
import { MembersTab } from "./application/MembersTab";
import { PublicTab } from "./application/PublicTab";
import { SettingsTab } from "./application/SettingsTab";

type Tab = "overview" | "integration" | "keys" | "members" | "public" | "settings";

const tabs = [
  { value: "overview", labelKey: "applications.tabOverview" },
  { value: "integration", labelKey: "applications.tabIntegration" },
  { value: "keys", labelKey: "applications.tabKeys" },
  { value: "members", labelKey: "applications.tabMembers" },
  { value: "public", labelKey: "applications.tabPublic" },
  { value: "settings", labelKey: "applications.tabSettings" },
] as const satisfies ReadonlyArray<{ value: Tab; labelKey: string }>;

function isTab(value: string | null): value is Tab {
  return tabs.some((tab) => tab.value === value);
}

export function ApplicationDetailPage() {
  const { t } = useTranslation();
  const { applicationId = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { applications, error, loading, reload } = useApplications();
  const application = applications.find((item) => item.id === applicationId);
  const environments = useEnvironments(application?.id);
  const requested = params.get("tab");
  const tab: Tab = isTab(requested) ? requested : "overview";
  useDocumentTitle(application?.name ?? t("applications.title"));

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader back={{ to: "/applications", label: t("applications.back") }} title={t("applications.notFound")} />
        <Notice tone="danger">{error}</Notice>
        <Button size="sm" variant="secondary" onClick={reload} className="self-start">
          {t("common.retry")}
        </Button>
      </div>
    );
  }

  if (!application) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader back={{ to: "/applications", label: t("applications.back") }} title={t("applications.title")} />
        {loading ? (
          <Skeleton className="h-96" />
        ) : (
          <EmptyState
            title={t("applications.notFound")}
            description={t("applications.notFoundDescription")}
            action={
              <Link to="/applications" className={buttonVariants({ variant: "secondary" })}>
                {t("applications.back")}
              </Link>
            }
          />
        )}
      </div>
    );
  }

  const tabProps = { application, environments, onUpdated: reload };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ to: "/applications", label: t("applications.back") }}
        title={application.name}
        description={
          <span className="font-mono text-xs">
            {application.slug}
            {application.isPublic ? ` · ${t("applications.public")}` : ""}
          </span>
        }
        actions={
          application.isPublic ? (
            <a
              href={`/p/${encodeURIComponent(application.slug)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "secondary" })}
            >
              {t("applications.viewPublicPage")}
              <ExternalLink aria-hidden />
            </a>
          ) : undefined
        }
      />

      <Tabs<Tab>
        label={t("applications.sections")}
        value={tab}
        onChange={(next) =>
          setParams(
            (previous) => {
              const nextParams = new URLSearchParams(previous);
              if (next === "overview") nextParams.delete("tab");
              else nextParams.set("tab", next);
              return nextParams;
            },
            { replace: true },
          )
        }
        options={tabs.map((item) => ({ value: item.value, label: t(item.labelKey) }))}
      />

      {tab === "overview" ? <ApplicationOverviewTab {...tabProps} /> : null}
      {tab === "integration" ? <IntegrationTab {...tabProps} /> : null}
      {tab === "keys" ? <KeysTab {...tabProps} /> : null}
      {tab === "members" ? <MembersTab {...tabProps} /> : null}
      {tab === "public" ? <PublicTab {...tabProps} /> : null}
      {tab === "settings" ? <SettingsTab {...tabProps} /> : null}
    </div>
  );
}
