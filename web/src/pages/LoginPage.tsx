import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { LocationState } from "../App";
import { AuthLayout } from "../components/shell/AuthLayout";
import { Button } from "../components/ui/Button";
import { Field } from "../components/ui/Field";
import { Input, PasswordInput } from "../components/ui/Input";
import { Notice } from "../components/ui/Notice";
import { ApiError, api, errorMessage } from "../lib/api";
import type { CurrentUser } from "../lib/apiTypes";

type Challenge = { id: string };
type LoginResponse = CurrentUser | { requires2fa: true; tempToken: string };

/** Only an in-app path may be used as the post-sign-in destination. */
function safeDestination(from: LocationState["from"] | undefined): string {
  if (!from || !from.pathname.startsWith("/") || from.pathname.startsWith("//") || from.pathname === "/login") return "/";
  return `${from.pathname}${from.search}`;
}

export function LoginPage({ onLogin }: { onLogin: (user: CurrentUser) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const state = (useLocation().state ?? null) as LocationState | null;
  const [error, setError] = useState("");
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [twoFactorToken, setTwoFactorToken] = useState<string | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const finish = (user: CurrentUser) => {
    onLogin(user);
    navigate(safeDestination(state?.from), { replace: true });
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await api<LoginResponse>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({
          username: form.get("username") || form.get("email"),
          password: form.get("password"),
          website: form.get("website"),
          challengeId: challenge?.id,
        }),
      });
      if ("requires2fa" in response) {
        setTwoFactorToken(response.tempToken);
        setTwoFactorCode("");
        return;
      }
      setChallenge(null);
      finish(response);
    } catch (cause) {
      if (cause instanceof ApiError && cause.body.code === "challenge_required" && cause.body.challengeId) {
        setChallenge({ id: cause.body.challengeId });
      }
      if (cause instanceof ApiError && ["invalid_credentials", "unauthorized", "challenge_required"].includes(cause.body.code)) {
        setError(t("login.invalidCredentials"));
      } else if (cause instanceof ApiError && cause.body.code === "rate_limited") {
        setError(t("login.rateLimited"));
      } else {
        setError(errorMessage(cause, t("common.error")));
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function submitTwoFactor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!twoFactorToken) return;
    setSubmitting(true);
    setError("");
    try {
      finish(await api<CurrentUser>("/api/v1/auth/2fa/verify", {
        method: "POST",
        body: JSON.stringify({ tempToken: twoFactorToken, code: twoFactorCode.trim() }),
      }));
    } catch (cause) {
      setError(errorMessage(cause, t("common.error")));
    } finally {
      setSubmitting(false);
    }
  }

  const twoFactor = twoFactorToken !== null;

  return (
    <AuthLayout>
      <section aria-labelledby="login-title" className="rounded-xl border border-border bg-card p-6 sm:p-8">
        <h1 id="login-title" className="text-xl font-semibold tracking-[-0.015em] text-label">
          {twoFactor ? t("login.twoFactorTitle") : t("login.title")}
        </h1>
        <p className="mt-1 text-sm text-secondary">{twoFactor ? t("login.twoFactorPrompt") : t("login.subtitle")}</p>

        <div className="mt-4 flex flex-col gap-2">
          {state?.reason === "expired" && !twoFactor ? <Notice tone="warning">{t("login.sessionExpired")}</Notice> : null}
          {challenge && !twoFactor ? <Notice tone="info">{t("login.verificationHint")}</Notice> : null}
          {error ? <Notice tone="danger">{error}</Notice> : null}
        </div>

        {twoFactor ? (
          <form onSubmit={(event) => void submitTwoFactor(event)} className="mt-6 flex flex-col gap-5">
            <Field label={t("login.twoFactorCode")}>
              <Input
                size="lg"
                name="code"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                maxLength={6}
                autoFocus
                required
                value={twoFactorCode}
                onChange={(event) => setTwoFactorCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                className="font-mono text-center text-xl font-semibold tracking-[0.4em]"
              />
            </Field>
            <Button type="submit" size="lg" loading={submitting} disabled={twoFactorCode.length < 6} className="w-full">
              {t("login.twoFactorSubmit")}
            </Button>
            <Button
              variant="plain"
              size="lg"
              className="w-full"
              onClick={() => {
                setTwoFactorToken(null);
                setError("");
              }}
            >
              {t("login.useAnotherAccount")}
            </Button>
          </form>
        ) : (
          <form onSubmit={(event) => void submit(event)} className="mt-6 flex flex-col gap-5">
            <Field label={t("login.username")}>
              <Input size="lg" name="username" autoComplete="username" autoFocus required />
            </Field>
            <Field label={t("login.password")}>
              <PasswordInput size="lg" name="password" autoComplete="current-password" required />
            </Field>
            {/* Honeypot: stays out of the tab order and is ignored by people and screen readers. */}
            <div className="hidden" aria-hidden>
              <label>
                {t("login.website")}
                <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <Button type="submit" size="lg" loading={submitting} className="w-full">
              {t("login.submit")}
            </Button>
          </form>
        )}
      </section>
    </AuthLayout>
  );
}
