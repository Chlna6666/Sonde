/** Zones offered in settings, most common first. The server validates whatever is saved. */
export const TIMEZONES = [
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
