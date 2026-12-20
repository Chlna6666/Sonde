import { Languages, Monitor, Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import { IconButton } from "../ui/IconButton";
import { Menu, MenuLabel, MenuRadioGroup, MenuRadioItem } from "../ui/Menu";
import { useThemeMode, useUiLocale } from "./preferences";

const themeIcons = { auto: Monitor, light: Sun, dark: Moon } as const;

/**
 * Icon-only toolbar control. The glyph shows the current choice; the menu lists every
 * option with a check mark on the active one.
 */
export function ThemeMenu({ size = "md", className }: { size?: "sm" | "md" | "lg"; className?: string }) {
  const { t } = useTranslation();
  const [mode, change] = useThemeMode();
  const Icon = themeIcons[mode];

  return (
    <Menu
      align="end"
      trigger={<IconButton tooltip={false} size={size} className={className} label={t("preferences.theme")} icon={<Icon />} />}
    >
      <MenuLabel>{t("preferences.theme")}</MenuLabel>
      <MenuRadioGroup value={mode} onValueChange={(value) => change(value as keyof typeof themeIcons)}>
        <MenuRadioItem value="auto">{t("preferences.auto")}</MenuRadioItem>
        <MenuRadioItem value="light">{t("preferences.light")}</MenuRadioItem>
        <MenuRadioItem value="dark">{t("preferences.dark")}</MenuRadioItem>
      </MenuRadioGroup>
    </Menu>
  );
}

export function LanguageMenu({ size = "md", className }: { size?: "sm" | "md" | "lg"; className?: string }) {
  const { t } = useTranslation();
  const [locale, change] = useUiLocale();

  return (
    <Menu
      align="end"
      trigger={
        <IconButton tooltip={false} size={size} className={className} label={t("preferences.language")} icon={<Languages />} />
      }
    >
      <MenuLabel>{t("preferences.language")}</MenuLabel>
      <MenuRadioGroup value={locale} onValueChange={(value) => change(value as "en" | "zh-CN")}>
        <MenuRadioItem value="zh-CN">{t("preferences.zhCN")}</MenuRadioItem>
        <MenuRadioItem value="en">{t("preferences.en")}</MenuRadioItem>
      </MenuRadioGroup>
    </Menu>
  );
}

/** Both preference controls, for chrome that keeps them side by side. */
export function PreferenceMenus({ size = "md", className }: { size?: "sm" | "md" | "lg"; className?: string }) {
  return (
    <div className={cn("flex items-center gap-1", className)}>
      <ThemeMenu size={size} />
      <LanguageMenu size={size} />
    </div>
  );
}
