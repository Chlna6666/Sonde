import { useCallback, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { getThemeMode, setThemeMode, type ThemeMode } from "../../lib/theme";
import type { Locale } from "../../i18n";

/** Appearance choice; "auto" follows the OS. Persists and applies immediately. */
export function useThemeMode() {
  const [mode, setMode] = useState<ThemeMode>(() => getThemeMode());
  const change = useCallback((next: ThemeMode) => {
    setMode(next);
    setThemeMode(next);
  }, []);
  return [mode, change] as const;
}

/** Display language; every control for it shares this one source of truth. */
export function useUiLocale() {
  const { i18n } = useTranslation();
  const locale: Locale = i18n.language.toLowerCase().startsWith("zh") ? "zh-CN" : "en";
  const change = useCallback((next: Locale) => void i18n.changeLanguage(next), [i18n]);
  return [locale, change] as const;
}

/** One labeled row with a trailing control, for compact preference lists. */
export function PreferenceRow({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm text-label">{title}</span>
      {children}
    </div>
  );
}
