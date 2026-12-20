import i18n from "../i18n";

/** UI language, for phrases that are themselves translated. Numbers and dates keep the visitor's own format. */
function uiLocale(): string {
  return typeof i18n.language === "string" && i18n.language.toLowerCase().startsWith("zh") ? "zh-CN" : "en-US";
}

function formatCount(value: number): string {
  return safeNumber(value).toLocaleString();
}

/** Coerce an API value into a finite non-negative number. */
export function safeNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, parsed);
}

export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(undefined, options).format(safeNumber(value));
}

/** Server distributions use lowercase "unknown" for missing OS, version, or language values. */
export function formatDistributionName(name: string): string {
  const trimmed = name.trim();
  return trimmed && trimmed.toLowerCase() !== "unknown" ? trimmed : i18n.t("common.unknown");
}

/** 1.2k / 3.4M, for dense table cells and chart axes. */
export function formatCompact(value: number): string {
  return new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(safeNumber(value));
}

/** Share of a whole: never negative, no sign. */
export function formatPercent(value: number, maximumFractionDigits = 1): string {
  return `${safeNumber(value).toLocaleString(undefined, { maximumFractionDigits })}%`;
}

/** Signed change against a previous period. The caller supplies the sign and arrow. */
export function formatChangePercent(value: number, maximumFractionDigits = 1): string {
  const magnitude = Math.abs(Number.isFinite(value) ? value : 0);
  return magnitude.toLocaleString(undefined, { maximumFractionDigits });
}

export function formatDateTime(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "—";
  return new Date(value).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "—";
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

/**
 * API day strings ("2026-09-02") as a short local range. The year appears only when it is not
 * the current one, so a tile-sized value stays readable. Built from date parts because parsing a
 * day string as UTC shifts it a day in zones behind Greenwich.
 */
export function formatDayRange(first: string, last: string): string {
  const parseDay = (day: string) => {
    const [year, month, date] = day.split("-").map(Number);
    return new Date(year, month - 1, date);
  };
  const start = parseDay(first);
  const end = parseDay(last);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return first === last ? first : `${first} – ${last}`;
  const options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  if (start.getFullYear() !== new Date().getFullYear() || end.getFullYear() !== new Date().getFullYear()) options.year = "numeric";
  if (start.getTime() === end.getTime()) return start.toLocaleDateString(undefined, options);
  return `${start.toLocaleDateString(undefined, options)} – ${end.toLocaleDateString(undefined, options)}`;
}

export function formatTime(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "—";
  return new Date(value).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

/** "3 min ago" / "in 2 hours"; falls back to an absolute time beyond ~30 days. */
export function formatRelativeTime(value: number, now = Date.now()): string {
  if (!Number.isFinite(value) || value <= 0) return "—";
  const diffSeconds = Math.round((value - now) / 1000);
  const abs = Math.abs(diffSeconds);
  if (abs < 45) return new Intl.RelativeTimeFormat(uiLocale(), { numeric: "auto" }).format(0, "second");
  if (abs > 60 * 60 * 24 * 30) return formatDateTime(value);
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["minute", 60],
    ["hour", 3600],
    ["day", 86400],
  ];
  let unit: Intl.RelativeTimeFormatUnit = "second";
  let divisor = 1;
  for (const [candidate, seconds] of units) {
    if (abs >= seconds) {
      unit = candidate;
      divisor = seconds;
    }
  }
  return new Intl.RelativeTimeFormat(uiLocale(), { numeric: "auto" }).format(
    Math.round(diffSeconds / divisor),
    unit,
  );
}

export function formatBytes(bytes: number): string {
  const value = safeNumber(bytes);
  if (value < 1024) return `${formatNumber(value)} B`;
  const units = ["KiB", "MiB", "GiB", "TiB"];
  let scaled = value / 1024;
  let unit = units[0];
  for (const next of units.slice(1)) {
    if (scaled < 1024) break;
    scaled /= 1024;
    unit = next;
  }
  return `${scaled.toLocaleString(undefined, { maximumFractionDigits: scaled >= 10 ? 1 : 2 })} ${unit}`;
}

/** "45s" / "3m 20s" / "2h 5m" / "4d 3h". */
export function formatDuration(milliseconds: number): string {
  const totalSeconds = Math.floor(safeNumber(milliseconds) / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes < 60) return `${totalMinutes}m ${totalSeconds % 60}s`;
  const totalHours = Math.floor(totalMinutes / 60);
  if (totalHours < 24) return `${totalHours}h ${totalMinutes % 60}m`;
  return `${Math.floor(totalHours / 24)}d ${totalHours % 24}h`;
}

/** Single-unit duration for chart axes: "45s" / "12m" / "3.4h" / "2d". */
export function formatCompactDuration(milliseconds: number): string {
  const value = safeNumber(milliseconds);
  if (value < 60_000) return `${Math.round(value / 1000)}s`;
  if (value < 3_600_000) return `${Math.round(value / 60_000)}m`;
  // Number() drops a trailing ".0" so whole units read "2h" and "2d".
  if (value < 86_400_000) return `${Number((value / 3_600_000).toFixed(value < 36_000_000 ? 1 : 0))}h`;
  return `${Number((value / 86_400_000).toFixed(value < 864_000_000 ? 1 : 0))}d`;
}

/** Monogram for an application or user: first two letters, upper-cased. */
export function monogram(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  return trimmed.slice(0, 2).toUpperCase();
}
