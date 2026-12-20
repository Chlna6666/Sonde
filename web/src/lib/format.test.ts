import { expect, test } from "vitest";
import { formatBytes, formatChangePercent, formatCompactDuration, formatDayRange, formatDistributionName, formatDuration, monogram, safeNumber } from "./format";
import { isOptionalHttpUrl, safeHttpUrl } from "./url";
import { timezoneSelectOptions, utcOffsetLabel } from "./timezone";

test("safeNumber coerces API values into finite non-negative numbers", () => {
  expect(safeNumber("12")).toBe(12);
  expect(safeNumber(-5)).toBe(0);
  expect(safeNumber(Number.NaN)).toBe(0);
  expect(safeNumber(null)).toBe(0);
});

test("formatDuration stays compact at every unit", () => {
  expect(formatDuration(45_000)).toBe("45s");
  expect(formatDuration(200_000)).toBe("3m 20s");
  expect(formatDuration(7_500_000)).toBe("2h 5m");
  expect(formatDuration(90_000_000)).toBe("1d 1h");
});

test("formatCompactDuration uses one unit for chart axes", () => {
  expect(formatCompactDuration(45_000)).toBe("45s");
  expect(formatCompactDuration(12 * 60_000)).toBe("12m");
  expect(formatCompactDuration(90 * 60_000)).toBe("1.5h");
  expect(formatCompactDuration(2 * 86_400_000)).toBe("2d");
});

test("formatBytes and monogram", () => {
  // One decimal from 10, two below; the decimal separator follows the machine locale.
  expect(formatBytes(900_000)).toMatch(/^878[.,]9 KiB$/);
  expect(formatBytes(1536)).toMatch(/^1[.,]5 KiB$/);
  expect(formatBytes(512)).toMatch(/^512 B$/);
  expect(monogram("flight deck")).toBe("FL");
  expect(monogram("  ")).toBe("?");
});

test("safeHttpUrl only accepts absolute http(s) URLs without credentials", () => {
  expect(safeHttpUrl("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
  expect(safeHttpUrl("http://example.com")).toBe("http://example.com/");
  expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
  expect(safeHttpUrl("data:text/html,<script>")).toBeNull();
  expect(safeHttpUrl("//example.com")).toBeNull();
  expect(safeHttpUrl("/relative")).toBeNull();
  expect(safeHttpUrl("https://user:pass@example.com")).toBeNull();
  expect(safeHttpUrl("")).toBeNull();
  expect(safeHttpUrl(null)).toBeNull();
  expect(isOptionalHttpUrl("  ")).toBe(true);
  expect(isOptionalHttpUrl("ftp://example.com")).toBe(false);
});

test("formatChangePercent keeps the magnitude of a fall", () => {
  expect(formatChangePercent(-3)).toBe("3");
  expect(formatChangePercent(12.5)).toBe("12.5");
  expect(formatChangePercent(Number.NaN)).toBe("0");
});

test("formatDayRange shortens API day strings and names the year only when it is not the current one", () => {
  const year = new Date().getFullYear();
  const short = (y: number, month: number, day: number) => new Date(y, month - 1, day).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  expect(formatDayRange(`${year}-09-02`, `${year}-11-18`)).toBe(`${short(year, 9, 2)} – ${short(year, 11, 18)}`);
  expect(formatDayRange(`${year}-09-02`, `${year}-09-02`)).toBe(short(year, 9, 2));
  const withYear = (month: number, day: number) =>
    new Date(year - 1, month - 1, day).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  expect(formatDayRange(`${year - 1}-12-03`, `${year - 1}-12-05`)).toBe(`${withYear(12, 3)} – ${withYear(12, 5)}`);
  expect(formatDayRange("bad", "input")).toBe("bad – input");
});

test("utcOffsetLabel names the zone's offset today", () => {
  expect(utcOffsetLabel("Asia/Shanghai")).toBe("UTC+8");
  expect(utcOffsetLabel("UTC")).toBe("UTC");
  expect(utcOffsetLabel("America/New_York")).toMatch(/^UTC-[45]$/);
  expect(utcOffsetLabel("Mars/Olympus_Mons")).toBeNull();
});

test("formatDistributionName localizes the server's unknown placeholder", () => {
  expect(formatDistributionName("unknown")).toBe("Unknown");
  expect(formatDistributionName(" UNKNOWN ")).toBe("Unknown");
  expect(formatDistributionName("")).toBe("Unknown");
  expect(formatDistributionName("Windows 11")).toBe("Windows 11");
});

test("timezone options cover the browser list plus the saved value", () => {
  const options = timezoneSelectOptions("Mars/Olympus_Mons");
  expect(options[0].value).toBe("UTC");
  expect(options.some((option) => option.value === "Asia/Shanghai")).toBe(true);
  expect(options.some((option) => option.value === "Mars/Olympus_Mons")).toBe(true);
  expect(options.find((option) => option.value === "Asia/Shanghai")?.label).toContain("UTC+8");
});
