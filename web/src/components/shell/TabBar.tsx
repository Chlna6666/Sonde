import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronRight, Ellipsis, LogOut, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import type { CurrentUser } from "../../lib/apiTypes";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { SegmentedControl } from "../ui/SegmentedControl";
import { commandShortcutLabel } from "./CommandPalette";
import { findActiveItem, moreDestinations, tabDestinations } from "./navigation";
import { PreferenceRow, useThemeMode, useUiLocale } from "./preferences";

interface TabBarProps {
  user: CurrentUser;
  onSignOut: () => void;
  onOpenCommand: () => void;
}

/** Phone chrome: four primary destinations plus "More" for the rest. */
export function TabBar({ user, onSignOut, onOpenCommand }: TabBarProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const active = findActiveItem(pathname);
  const moreActive = Boolean(active) && !tabDestinations.some((item) => item.to === active?.to);

  return (
    <>
      <nav
        aria-label={t("nav.primary")}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-elevated/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <ul className="grid h-[var(--tabbar-height)] grid-cols-5">
          {tabDestinations.map((item) => {
            const Icon = item.icon;
            const selected = active?.to === item.to;
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  aria-current={selected ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-0.5 text-caption transition-colors duration-150 ease-out [&_svg]:size-6",
                    selected ? "text-accent" : "text-secondary [&_svg]:text-tertiary",
                  )}
                >
                  <Icon aria-hidden />
                  {t(item.labelKey)}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen(true)}
              className={cn(
                "flex h-full w-full flex-col items-center justify-center gap-0.5 text-caption transition-colors duration-150 ease-out [&_svg]:size-6",
                moreActive ? "text-accent" : "text-secondary [&_svg]:text-tertiary",
              )}
            >
              <Ellipsis aria-hidden />
              {t("nav.more")}
            </button>
          </li>
        </ul>
      </nav>
      <MoreSheet user={user} onSignOut={onSignOut} onOpenCommand={onOpenCommand} open={moreOpen} onOpenChange={setMoreOpen} />
    </>
  );
}

interface MoreSheetProps extends TabBarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** "More": search, the remaining destinations, the two preferences, and the account. */
function MoreSheet({ user, onSignOut, onOpenCommand, open, onOpenChange }: MoreSheetProps) {
  const { t } = useTranslation();
  const [theme, changeTheme] = useThemeMode();
  const [locale, changeLocale] = useUiLocale();

  return (
    <Dialog open={open} onClose={() => onOpenChange(false)} title={t("nav.more")} size="sm" className="lg:hidden">
      <button
        type="button"
        onClick={() => {
          onOpenChange(false);
          onOpenCommand();
        }}
        className="mb-2 flex h-11 w-full items-center gap-3 rounded-md border border-border bg-fill px-2.5 text-sm text-secondary transition-colors duration-150 ease-out hover:bg-fill-hover hover:text-label"
      >
        <Search aria-hidden className="size-4 text-tertiary" />
        {t("command.jump")}
        <kbd className="ml-auto rounded border border-border bg-card px-1.5 font-sans text-caption text-tertiary">
          {commandShortcutLabel()}
        </kbd>
      </button>
      <ul className="-mx-2 flex flex-col">
        {moreDestinations.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.to}>
              <Link
                to={item.to}
                onClick={() => onOpenChange(false)}
                className="flex h-11 items-center gap-3 rounded-md px-2 text-sm text-label transition-colors duration-150 ease-out hover:bg-hover [&>svg]:size-5 [&>svg]:text-secondary [&>svg:last-child]:ml-auto [&>svg:last-child]:text-tertiary"
              >
                <Icon aria-hidden />
                {t(item.labelKey)}
                <ChevronRight aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex flex-col gap-4 border-t border-separator pt-4">
        <PreferenceRow title={t("preferences.theme")}>
          <SegmentedControl
            size="sm"
            label={t("preferences.theme")}
            value={theme}
            onChange={changeTheme}
            options={[
              { value: "auto", label: t("preferences.auto") },
              { value: "light", label: t("preferences.light") },
              { value: "dark", label: t("preferences.dark") },
            ]}
          />
        </PreferenceRow>
        <PreferenceRow title={t("preferences.language")}>
          <SegmentedControl
            size="sm"
            label={t("preferences.language")}
            value={locale}
            onChange={changeLocale}
            options={[
              { value: "zh-CN", label: t("preferences.zhCN") },
              { value: "en", label: t("preferences.en") },
            ]}
          />
        </PreferenceRow>
        <PreferenceRow title={user.email}>
          <Button size="sm" variant="secondary" icon={<LogOut />} onClick={onSignOut}>
            {t("nav.logout")}
          </Button>
        </PreferenceRow>
      </div>
    </Dialog>
  );
}
