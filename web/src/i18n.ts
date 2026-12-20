import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import type en from "./locales/en.json";

export type Locale = "en" | "zh-CN";
export const defaultLng: Locale = "zh-CN";
const LOCALE_KEY = "sonde_locale";

// Both JSON files carry the same keys (i18n.test.ts checks it), so the English file is the
// single source of key types: t("…") with a key that no locale defines does not compile.
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: typeof en };
  }
}

/** Maps any language tag onto one of the two interface languages. */
export function normalizeLocale(lng: string): Locale {
  return lng.toLowerCase().startsWith("zh") ? "zh-CN" : "en";
}

/** Keeps <html lang> in step so assistive technology announces content in the right language. */
function applyDocumentLanguage(locale: Locale): void {
  if (typeof document !== "undefined") document.documentElement.lang = locale;
}

export function getInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem(LOCALE_KEY);
    if (saved === "en" || saved === "zh-CN") return saved;
    const nav = typeof navigator !== "undefined" ? navigator.language.toLowerCase() : "";
    if (nav.startsWith("zh")) return "zh-CN";
    if (nav.startsWith("en")) return "en";
  } catch {
    // Storage can be unavailable in private modes; the default applies.
  }
  return defaultLng;
}

export async function loadLocaleResource(lng: string): Promise<Record<string, string>> {
  const normalized = normalizeLocale(lng);
  if (normalized === "zh-CN") {
    const mod = await import("./locales/zh-CN.json");
    return mod.default;
  }
  const mod = await import("./locales/en.json");
  return mod.default;
}

const dynamicLoaderBackend = {
  type: "backend" as const,
  init: () => {},
  read(
    language: string,
    _namespace: string,
    callback: (err: Error | null, data?: Record<string, string>) => void
  ) {
    loadLocaleResource(language)
      .then((data) => callback(null, data))
      .catch((err) => callback(err instanceof Error ? err : new Error(String(err))));
  },
};

/**
 * "{{count, compact}}" for table-sized figures such as 1.8K. Counts stay numbers so i18next
 * can still pick the singular or plural sentence around them.
 */
const compactNumbers = {
  type: "3rdParty" as const,
  init(instance: typeof i18n) {
    instance.services.formatter?.addCached("compact", (lng) => (value: unknown) => {
      const number = typeof value === "number" ? value : Number(value);
      if (!Number.isFinite(number)) return String(value ?? "");
      return new Intl.NumberFormat(lng, { notation: "compact", maximumFractionDigits: 1 }).format(Math.max(0, number));
    });
  },
};

export const i18nPromise = i18n
  .use(dynamicLoaderBackend)
  .use(compactNumbers)
  .use(initReactI18next)
  .init({
    lng: getInitialLocale(),
    load: "currentOnly",
    fallbackLng: false,
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  });

i18n.on("languageChanged", (lng) => {
  const locale = normalizeLocale(lng);
  try {
    localStorage.setItem(LOCALE_KEY, locale);
  } catch {
    // Storage can be unavailable in private modes; the choice lasts for this session only.
  }
  applyDocumentLanguage(locale);
});

export async function initI18n(): Promise<typeof i18n> {
  await i18nPromise;
  applyDocumentLanguage(normalizeLocale(i18n.language));
  return i18n;
}

export default i18n;
