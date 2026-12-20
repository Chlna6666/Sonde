/**
 * Shared chart theme built on the design tokens in styles/tokens.css, so every chart follows
 * the light or dark scheme without knowing which one is active.
 *
 * Contract:
 * - Series colors come from `chartColor(index)` (or `CHART_PALETTE`); never a raw color.
 * - Axis labels and tick values use the text tokens, never a series color: a saturated chart
 *   color used as text fails contrast in the light scheme.
 * - Dot halos use `ACTIVE_DOT_HALO` so the active point reads on any surface.
 * - OS logos in `PlatformIcon` are the one documented exception: fixed brand colors, used
 *   for icons and fills only, never for text.
 */

/** Theme-aware categorical palette in priority order. */
export const CHART_PALETTE = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
  "var(--chart-7)",
  "var(--chart-8)",
  "var(--chart-9)",
  "var(--chart-10)",
] as const;

/** Pick a palette color by index, wrapping around the palette in both directions. */
export function chartColor(index: number): string {
  const size = CHART_PALETTE.length;
  return CHART_PALETTE[((index % size) + size) % size];
}

/**
 * Shorten an ISO-style datetime label for axis ticks:
 * "2026-09-14T08:00" / "2026-09-14" -> "09-14"; short labels pass through.
 */
export function shortDayLabel(label: string): string {
  if (label.length > 10) return label.slice(11);
  if (label.length > 5) return label.slice(5);
  return label;
}

/** Compact numeric formatter for axis ticks: 950 -> 950, 1200 -> 1.2k, 3M -> 3M. */
export function compactNumber(value: number): string {
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (value >= 1_000) {
    const k = value / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return String(value);
}

/** Theme-aware halo color for active dots / point markers. */
export const ACTIVE_DOT_HALO = "var(--bg-elevated)";

/** Axis labels: 11px, secondary text color, never a series color. */
export const AXIS_TICK = { fontSize: 11, fill: "var(--text-secondary)" } as const;

/** Horizontal gridlines only, on the hairline token. */
export const GRID_STROKE = "var(--border)";

/** The vertical guide drawn under the pointer. */
export const CURSOR_STROKE = "var(--separator)";

/** The active point on any series. */
export const ACTIVE_DOT = { r: 4, strokeWidth: 2, stroke: ACTIVE_DOT_HALO } as const;
