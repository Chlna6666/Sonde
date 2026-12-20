import type { Application, Environment } from "../../lib/apiTypes";
import { api } from "../../lib/api";

export interface ApplicationTabProps {
  application: Application;
  environments: Environment[];
  /** Re-reads the application list after a change so the header shows current values. */
  onUpdated: () => void;
}

export type ApplicationPatch = Pick<
  Application,
  "name" | "slug" | "retentionDays" | "isPublic" | "description" | "githubUrl" | "websiteUrl" | "customHeader"
>;

/** The one writer for application settings; the public-page and settings forms both go through it. */
export function updateApplication(application: Application, patch: ApplicationPatch) {
  return api<void>(applicationPath(application.id), { method: "PATCH", body: JSON.stringify(patch) });
}

export function applicationPath(id: string): string {
  return `/api/v1/admin/applications/${encodeURIComponent(id)}`;
}

/** Name given to the ingest key created with a new application. */
export const DEFAULT_KEY_NAME = "Default Ingest Key";

/** Public page URLs use the slug, so it stays lowercase kebab-case. */
export const SLUG_PATTERN = "[a-z0-9]+(?:-[a-z0-9]+)*";

export const retentionOptions = [
  { value: 30, labelKey: "applications.retention30" },
  { value: 90, labelKey: "applications.retention90" },
  { value: 180, labelKey: "applications.retention180" },
  { value: 365, labelKey: "applications.retention365" },
  { value: 730, labelKey: "applications.retention730" },
  { value: 3650, labelKey: "applications.retention3650" },
] as const;

/** Derive a URL-safe slug from a display name. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
