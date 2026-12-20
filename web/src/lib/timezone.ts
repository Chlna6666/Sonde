/** A handful of common zones shown even when `Intl.supportedValuesOf` is unavailable. */
const COMMON_TIMEZONES = [
  "Asia/Shanghai",
  "UTC",
  "Asia/Tokyo",
  "Asia/Singapore",
  "Europe/London",
  "Europe/Paris",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
] as const;

/**
 * Every IANA zone the browser knows, filtered by supportedValuesOf when present, plus the
 * server's current value so a saved legacy or custom zone never disappears from the list.
 */
export function timezoneSelectOptions(selected?: string): Array<{ value: string; label: string }> {
  const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
  const supported = typeof intl.supportedValuesOf === "function" ? intl.supportedValuesOf("timeZone") : [];
  const zones = new Set<string>(["UTC", ...COMMON_TIMEZONES, ...supported]);
  const selectedZone = selected?.trim();
  if (selectedZone) zones.add(selectedZone);

  return [...zones]
    .map((zone) => {
      const offset = utcOffsetLabel(zone);
      return { value: zone, label: offset ? `${zone} · ${offset}` : zone };
    })
    .sort((left, right) => {
      if (left.value === "UTC") return -1;
      if (right.value === "UTC") return 1;
      return left.value.localeCompare(right.value);
    });
}

/** "UTC+8" / "UTC-5" / "UTC" for a zone today, or null when the browser cannot format it. */
export function utcOffsetLabel(timeZone: string): string | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortOffset" }).formatToParts(new Date());
    const name = parts.find((part) => part.type === "timeZoneName")?.value ?? "";
    if (!name) return null;
    const offset = name.replace(/^GMT([+-])/, "UTC$1");
    // ICU reports the reference zone as "GMT+0" on some runtimes.
    return /^UTC[+-]0$/.test(offset) ? "UTC" : offset;
  } catch {
    return null;
  }
}
