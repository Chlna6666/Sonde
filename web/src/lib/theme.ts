export type ThemeMode = "auto" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

const QUERY = "(prefers-color-scheme: dark)";
const STORAGE_KEY = "sonde-theme";

/** Must match the two <meta name="theme-color"> tags in index.html. */
const THEME_COLORS: Record<ResolvedTheme, string> = { light: "#f2f2f7", dark: "#0e0e10" };

export function getThemeMode(): ThemeMode {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "auto") return stored;
  } catch {
    // Storage blocked: follow the system.
  }
  return "auto";
}

export function setThemeMode(mode: ThemeMode) {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Storage blocked: the choice still applies for this session.
  }
  applyTheme(mode);
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  return mode === "auto" ? (matchMedia(QUERY).matches ? "dark" : "light") : mode;
}

export function initializeTheme() {
  applyTheme(getThemeMode());
  matchMedia(QUERY).addEventListener("change", () => applyTheme(getThemeMode()));
}

/**
 * "auto" removes `data-theme` so `color-scheme: light dark` follows the OS without JS;
 * a pinned theme sets the attribute and every token resolves through it.
 */
function applyTheme(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === "auto") delete root.dataset.theme;
  else root.dataset.theme = mode;
  root.dataset.themeMode = mode;

  // With a pinned theme both media variants get the same color, otherwise the browser
  // would tint the address bar with the OS scheme instead of the chosen one.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const color = mode === "auto" ? THEME_COLORS[meta.media.includes("dark") ? "dark" : "light"] : THEME_COLORS[resolveTheme(mode)];
    meta.setAttribute("content", color);
  }
}
