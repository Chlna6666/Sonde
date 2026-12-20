import { useState, type FormEvent } from "react";
import { Database, KeyRound, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AuthLayout } from "../components/shell/AuthLayout";
import { Button } from "../components/ui/Button";
import { Field } from "../components/ui/Field";
import { Input, PasswordInput } from "../components/ui/Input";
import { Notice } from "../components/ui/Notice";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { ApiError, api, errorMessage } from "../lib/api";

type DatabaseType = "sqlite" | "postgresql" | "mysql";

const engines: ReadonlyArray<{ value: DatabaseType; label: string }> = [
  { value: "sqlite", label: "SQLite" },
  { value: "postgresql", label: "PostgreSQL" },
  { value: "mysql", label: "MySQL" },
];

const databaseUrlExamples: Record<Exclude<DatabaseType, "sqlite">, string> = {
  postgresql: "postgres://sonde:password@localhost:5432/sonde",
  mysql: "mysql://sonde:password@localhost:3306/sonde",
};

export function SetupPage({ onComplete }: { onComplete: () => void }) {
  const { t, i18n } = useTranslation();
  const [databaseType, setDatabaseType] = useState<DatabaseType>("sqlite");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/v1/setup/complete", {
        method: "POST",
        headers: { "x-sonde-setup-code": String(form.get("setupCode") ?? "").trim() },
        body: JSON.stringify({
          databaseType,
          databaseUrl: databaseType === "sqlite" ? null : form.get("databaseUrl"),
          locale: i18n.language,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          email: form.get("email"),
          username: form.get("username"),
          password: form.get("password"),
          secureCookie: window.location.protocol === "https:",
        }),
      });
      onComplete();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) setError(t("setup.tokenError"));
      else if (cause instanceof ApiError && cause.body.code === "password_length") setError(t("setup.passwordLengthError"));
      else if (cause instanceof ApiError && cause.body.code === "password_blocked") setError(t("setup.passwordBlockedError"));
      else setError(errorMessage(cause, t("common.error")));
    } finally {
      setSubmitting(false);
    }
  }

  const steps = [
    { icon: Database, title: t("setup.storageStep"), description: t("setup.storageStepDesc") },
    { icon: KeyRound, title: t("setup.adminStep"), description: t("setup.adminStepDesc") },
    { icon: ShieldCheck, title: t("setup.sealStep"), description: t("setup.sealStepDesc") },
  ];

  return (
    <AuthLayout size="wide">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:items-center lg:gap-16">
        <section className="hidden lg:block">
          <h1 className="text-2xl font-semibold tracking-[-0.015em] text-label">{t("setup.title")}</h1>
          <p className="mt-2 max-w-md text-sm text-secondary">{t("setup.description")}</p>
          <ol className="mt-8 flex flex-col gap-5">
            {steps.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-fill text-secondary [&_svg]:size-[18px]">
                  <step.icon aria-hidden />
                </span>
                <div>
                  <div className="text-sm font-semibold text-label">
                    <span className="text-tertiary">{index + 1}.</span> {step.title}
                  </div>
                  <div className="mt-0.5 text-sm text-secondary">{step.description}</div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="setup-title" className="rounded-xl border border-border bg-card p-6 sm:p-8">
          <h1 id="setup-title" className="text-xl font-semibold tracking-[-0.015em] text-label">
            {t("setup.formTitle")}
          </h1>
          <p className="mt-1 text-sm text-secondary">{t("setup.formDescription")}</p>

          <form onSubmit={(event) => void submit(event)} className="mt-6 flex flex-col gap-5" aria-describedby={error ? "setup-error" : undefined}>
            <Field label={t("setup.token")} hint={t("setup.tokenHint")}>
              <Input size="lg" name="setupCode" autoComplete="off" spellCheck={false} className="font-mono uppercase tracking-[0.2em]" required autoFocus />
            </Field>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-secondary">{t("setup.engine")}</span>
              <SegmentedControl label={t("setup.engine")} value={databaseType} onChange={setDatabaseType} options={engines} fullWidth />
            </div>

            {databaseType === "sqlite" ? (
              <Notice tone="info">
                <span className="font-medium">{t("setup.sqliteManaged")}</span> {t("setup.sqliteManagedDesc")}
              </Notice>
            ) : (
              <Field label={t("setup.database")} hint={t("setup.databaseHint")}>
                <Input size="lg" name="databaseUrl" defaultValue={databaseUrlExamples[databaseType]} key={databaseType} autoComplete="url" spellCheck={false} className="font-mono text-sm" required />
              </Field>
            )}

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={t("setup.email")}>
                <Input size="lg" name="email" type="email" autoComplete="email" required />
              </Field>
              <Field label={t("setup.username")}>
                <Input size="lg" name="username" autoComplete="username" required />
              </Field>
            </div>

            <Field label={t("setup.password")} hint={t("setup.passwordHint")}>
              <PasswordInput size="lg" name="password" autoComplete="new-password" minLength={15} maxLength={128} required />
            </Field>

            {error ? (
              <div id="setup-error">
                <Notice tone="danger">{error}</Notice>
              </div>
            ) : null}

            <Button type="submit" size="lg" loading={submitting} className="w-full">
              {t("setup.submit")}
            </Button>
          </form>
        </section>
      </div>
    </AuthLayout>
  );
}
