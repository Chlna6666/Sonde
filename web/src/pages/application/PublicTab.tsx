import { useState, type FormEvent } from "react";
import { ExternalLink } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardFooter, CardHeader } from "../../components/ui/Card";
import { CopyButton } from "../../components/ui/CopyButton";
import { Field } from "../../components/ui/Field";
import { Input } from "../../components/ui/Input";
import { Notice } from "../../components/ui/Notice";
import { Switch } from "../../components/ui/Switch";
import { useToast } from "../../components/ui/Toast";
import { Textarea } from "../../components/ui/Textarea";
import { isOptionalHttpUrl } from "../../lib/url";
import { updateApplication, type ApplicationTabProps } from "./shared";

const linkFields = [
  { key: "githubUrl", labelKey: "applications.githubUrl", hintKey: "applications.githubUrlHint" },
  { key: "websiteUrl", labelKey: "applications.websiteUrl", hintKey: "applications.websiteUrlHint" },
] as const;

type LinkField = (typeof linkFields)[number]["key"];
type FormState = Record<LinkField, string> & { description: string; customHeader: string };

function formState(application: ApplicationTabProps["application"]): FormState {
  return {
    description: application.description ?? "",
    customHeader: application.customHeader ?? "",
    githubUrl: application.githubUrl ?? "",
    websiteUrl: application.websiteUrl ?? "",
  };
}

export function PublicTab({ application, onUpdated }: ApplicationTabProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [isPublic, setIsPublic] = useState(application.isPublic ?? false);
  const [form, setForm] = useState<FormState>(() => formState(application));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const original = formState(application);
  const formKeys: ReadonlyArray<keyof FormState> = ["description", "customHeader", "githubUrl", "websiteUrl"];
  const dirty = isPublic !== (application.isPublic ?? false) || formKeys.some((key) => original[key] !== form[key]);
  const invalidLink = linkFields.find((field) => !isOptionalHttpUrl(form[field.key]));
  const publicUrl = `${window.location.origin}/p/${encodeURIComponent(application.slug)}`;

  const set = (key: keyof FormState) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invalidLink) return;
    setSaving(true);
    setError("");
    try {
      await updateApplication(application, {
        name: application.name,
        slug: application.slug,
        retentionDays: application.retentionDays,
        isPublic,
        description: form.description.trim() || null,
        githubUrl: form.githubUrl.trim() || null,
        websiteUrl: form.websiteUrl.trim() || null,
        customHeader: form.customHeader.trim() || null,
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
    <form onSubmit={(event) => void submit(event)}>
      <Card>
        <CardHeader title={t("applications.tabPublic")} description={t("applications.isPublicHint")} />
        <CardContent className="flex flex-col gap-5 pt-4">
          <Field label={t("applications.enablePublic")} hint={isPublic ? t("applications.publicUrlHint") : undefined}>
            <div className="flex items-center gap-3">
              <Switch label={t("applications.enablePublic")} checked={isPublic} onCheckedChange={setIsPublic} />
              {isPublic ? (
                <>
                  <code className="min-w-0 flex-1 truncate font-mono text-xs text-secondary">{publicUrl}</code>
                  <CopyButton size="sm" variant="secondary" value={publicUrl} />
                  <a
                    href={publicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t("applications.viewPublicPage")}
                    className="inline-flex size-8 items-center justify-center rounded-md bg-fill text-label transition-colors duration-150 ease-out hover:bg-fill-hover [&_svg]:size-4"
                  >
                    <ExternalLink aria-hidden />
                  </a>
                </>
              ) : null}
            </div>
          </Field>

          <Field label={t("applications.description")}>
            <Textarea value={form.description} onChange={set("description")} rows={3} maxLength={2000} />
          </Field>
          <Field label={t("applications.customTagline")} hint={t("applications.customTaglineHint")}>
            <Input value={form.customHeader} onChange={set("customHeader")} maxLength={200} />
          </Field>
          {linkFields.map((field) => (
            <Field key={field.key} label={t(field.labelKey)} hint={t(field.hintKey)} error={invalidLink?.key === field.key ? t("common.invalidUrl") : undefined}>
              <Input
                type="url"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                placeholder="https://"
                value={form[field.key]}
                onChange={set(field.key)}
                invalid={invalidLink?.key === field.key}
                maxLength={2048}
              />
            </Field>
          ))}
          {error ? <Notice tone="danger">{error}</Notice> : null}
        </CardContent>
        <CardFooter>
          <span className="text-xs text-tertiary">{t("applications.publicFooterHint")}</span>
          <Button type="submit" loading={saving} disabled={!dirty || Boolean(invalidLink)}>
            {t("common.save")}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
