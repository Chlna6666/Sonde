import { Compass, Fingerprint, ScrollText, Timer } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { CodeBlock } from "../../components/ui/CodeBlock";
import { type ApplicationTabProps } from "./shared";

/** The official SDK lives in this repository; the snippets point at the running server. */
export function IntegrationTab({ application }: ApplicationTabProps) {
  const { t } = useTranslation();
  const origin = window.location.origin;

  const dependency = [
    'sonde-sdk = { git = "https://github.com/Chlna6666/Sonde" }',
    'tokio = { version = "1", features = ["macros", "rt-multi-thread"] }',
  ].join("\n");

  const example = [
    "use sonde_sdk::{Event, SondeClient, load_or_create_device_id};",
    "",
    "#[tokio::main]",
    "async fn main() -> sonde_sdk::Result<()> {",
    '    let device_id = load_or_create_device_id("data/sonde-device-id")?;',
    "    let sonde = SondeClient::builder(",
    `        "${origin}",`,
    '        std::env::var("SONDE_BOOTSTRAP_KEY").expect("missing SONDE_BOOTSTRAP_KEY"),',
    "        device_id,",
    "    )",
    '    .app_version(env!("CARGO_PKG_VERSION"))',
    '    .system_language("zh-CN")',
    '    .disk_spool("data/sonde-spool")',
    "    .connect()",
    "    .await?;",
    "",
    "    sonde.event(",
    '        Event::new("app_startup").attribute("channel", "stable")',
    "    ).await?;",
    "",
    "    sonde.shutdown().await?;",
    "    Ok(())",
    "}",
  ].join("\n");

  const logSnippet = [
    `curl -X POST "${origin}/api/v1/ingest/logs" \\`,
    '  -H "Authorization: Bearer <API_KEY>" \\',
    '  -H "Content-Type: application/json" \\',
    "  -d '[",
    "    {",
    '      "level": "info",',
    '      "message": "User order placed successfully",',
    '      "logger": "checkout-service",',
    '      "traceId": "trace-9876543210abcdef",',
    '      "attributes": {',
    '        "orderId": "ord-12345",',
    '        "userId": "user-888"',
    "      }",
    "    }",
    "  ]'",
  ].join("\n");

  const facts = [
    { icon: Fingerprint, title: t("applications.sdkFactDeviceId"), text: t("applications.sdkFactDeviceIdDesc") },
    { icon: Timer, title: t("applications.sdkFactTimeSession"), text: t("applications.sdkFactTimeSessionDesc") },
    { icon: Compass, title: t("applications.sdkFactReliable"), text: t("applications.sdkFactReliableDesc") },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader title={t("applications.sdkOfficialGit")} description={t("applications.sdkOfficialGitDesc")} />
        <CardContent>
          <ul className="grid gap-4 sm:grid-cols-3">
            {facts.map((fact) => (
              <li key={fact.title} className="flex gap-3">
                <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-fill text-secondary [&_svg]:size-4">
                  <fact.icon />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-label">{fact.title}</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-secondary">{fact.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <CodeBlock title="Cargo.toml" code={dependency} />
      <CodeBlock title={t("applications.sdkMinimalIntegration")} code={example} />
      <p className="text-sm leading-relaxed text-secondary">{t("applications.sdkGuidance")}</p>

      <Card>
        <CardHeader
          title={
            <span className="inline-flex items-center gap-2">
              <ScrollText aria-hidden className="size-[18px] text-secondary" />
              {t("applications.logIngestGuide")}
            </span>
          }
          description={t("applications.logIngestDescription")}
          actions={
            <Link to={`/logs?applicationId=${encodeURIComponent(application.id)}`} className="text-sm text-accent hover:underline">
              {t("applications.viewLogs")}
            </Link>
          }
        />
        <CardContent>
          <CodeBlock title={t("applications.logSnippetTitle")} code={logSnippet} />
          <p className="mt-3 text-xs text-tertiary">
            {t("applications.ingestEndpoint")} <code className="font-mono text-secondary">{origin}/api/v1/ingest</code>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
