import { Link, useLocation } from "react-router-dom";
import { LogOut, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import type { CurrentUser } from "../../lib/apiTypes";
import { highestRole } from "../../lib/roles";
import { Avatar } from "../ui/Identity";
import { Menu, MenuItem, MenuLabel } from "../ui/Menu";
import { Brand } from "./Brand";
import { commandShortcutLabel } from "./CommandPalette";
import { isDestinationActive, navigation } from "./navigation";
import { PreferenceMenus } from "./PreferenceMenus";

const roleLabelKeys = { User: "roles.user", Admin: "roles.admin", "Super Admin": "roles.superAdmin" } as const;

/** Desktop chrome: grouped destinations, the command palette trigger, and the account controls. */
export function Sidebar({
  user,
  onSignOut,
  onOpenCommand,
}: {
  user: CurrentUser;
  onSignOut: () => void;
  onOpenCommand: () => void;
}) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const role = highestRole(user.roles);

  return (
    <aside aria-label={t("nav.primary")} className="fixed inset-y-0 left-0 z-40 hidden w-[var(--sidebar-width)] flex-col border-r border-border bg-sidebar lg:flex">
      <div className="flex h-14 shrink-0 items-center px-4">
        <Brand />
      </div>

      <div className="px-3 pb-2">
        <button
          type="button"
          onClick={onOpenCommand}
          className="flex h-8 w-full items-center gap-2 rounded-md border border-border bg-fill px-2.5 text-sm text-secondary transition-colors duration-150 ease-out hover:bg-fill-hover hover:text-label [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-tertiary"
        >
          <Search aria-hidden />
          <span className="min-w-0 flex-1 truncate text-left">{t("command.jump")}</span>
          <kbd className="shrink-0 rounded border border-border bg-card px-1.5 font-sans text-caption text-tertiary">
            {commandShortcutLabel()}
          </kbd>
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        {navigation.map((group, index) => (
          <div key={group.labelKey ?? group.items[0]?.to} className={index === 0 ? "" : "mt-6"}>
            {group.labelKey ? (
              <div className="px-2.5 pb-1.5 text-caption font-semibold text-tertiary">{t(group.labelKey)}</div>
            ) : null}
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const active = isDestinationActive(pathname, item);
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors duration-150 ease-out",
                        active ? "bg-accent-subtle text-label" : "text-secondary hover:bg-hover hover:text-label",
                      )}
                    >
                      <Icon aria-hidden className={cn("size-[18px] shrink-0", active ? "text-accent" : "text-tertiary")} />
                      <span className="truncate">{t(item.labelKey)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-border p-3">
        <div className="flex items-center gap-1">
          <Menu
            align="start"
            side="top"
            trigger={
              <button
                type="button"
                aria-label={t("nav.account")}
                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md p-1.5 text-left transition-colors duration-150 ease-out hover:bg-hover"
              >
                <Avatar name={user.username} className="size-7" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-label">{user.username}</span>
                  <span className="block truncate text-caption text-tertiary">{t(roleLabelKeys[role])}</span>
                </span>
              </button>
            }
          >
            <MenuLabel>{user.email}</MenuLabel>
            <MenuItem onSelect={onSignOut}>
              <LogOut />
              {t("nav.logout")}
            </MenuItem>
          </Menu>
          <PreferenceMenus />
        </div>
      </div>
    </aside>
  );
}
