import { Link } from "react-router-dom";
import { Radar } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";

/** Wordmark and tile. The glyph is a radar sweep: a probe listening for signals. */
export function Brand({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <Link to="/" aria-label={t("brand.name")} className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden
        className="flex size-7 items-center justify-center rounded-[22%] bg-accent text-on-accent [&_svg]:size-4"
      >
        <Radar />
      </span>
      <span className="text-base font-semibold tracking-tight text-label">{t("brand.name")}</span>
    </Link>
  );
}
