import { Suspense, useCallback, useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api, setCsrfToken } from "../../lib/api";
import type { CurrentUser } from "../../lib/apiTypes";
import { Spinner } from "../ui/Spinner";
import { CommandPalette } from "./CommandPalette";
import { Sidebar } from "./Sidebar";
import { TabBar } from "./TabBar";

/** Full-page waiting state for the first paint, before anything is known. */
export function BootScreen() {
  const { t } = useTranslation();
  return (
    <main aria-busy className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-window">
      <Spinner className="size-6" />
      <span className="sr-only">{t("common.loading")}</span>
    </main>
  );
}

/** In-place waiting state for a page that is still loading its code. */
function PageLoading() {
  const { t } = useTranslation();
  return (
    <div aria-busy className="flex min-h-[50vh] items-center justify-center">
      <Spinner />
      <span className="sr-only">{t("common.loading")}</span>
    </div>
  );
}

/** Application frame: navigation on the leading edge, one scrollable content column. */
export function Shell({ user, onLogout }: { user: CurrentUser; onLogout: () => void }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [commandOpen, setCommandOpen] = useState(false);

  const signOut = useCallback(async () => {
    await api<void>("/api/v1/auth/logout", { method: "POST" }).catch(() => undefined);
    setCsrfToken("");
    onLogout();
  }, [onLogout]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const openCommand = useCallback(() => setCommandOpen(true), []);

  return (
    <>
      <a href="#main-content" className="skip-link">
        {t("shell.skipToContent")}
      </a>
      <div className="min-h-dvh">
        <Sidebar user={user} onSignOut={() => void signOut()} onOpenCommand={openCommand} />
        <div className="lg:pl-[var(--sidebar-width)]">
          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-[var(--content-max-width)] px-4 pt-6 pb-[calc(var(--tabbar-height)_+_env(safe-area-inset-bottom)_+_24px)] outline-none lg:px-8 lg:pt-8 lg:pb-8"
          >
            <Suspense fallback={<PageLoading />}>
              <div key={pathname} className="animate-page-in">
                <Outlet context={{ user }} />
              </div>
            </Suspense>
          </main>
        </div>
        <TabBar user={user} onSignOut={() => void signOut()} onOpenCommand={openCommand} />
        <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
      </div>
    </>
  );
}
