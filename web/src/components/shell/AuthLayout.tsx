import type { ReactNode } from "react";
import { cn } from "../../lib/utils";
import { Brand } from "./Brand";
import { PreferenceMenus } from "./PreferenceMenus";

/** Frame for sign-in and first-run setup: brand, preferences, and one centered column. */
export function AuthLayout({ children, size = "compact", className }: { children: ReactNode; size?: "compact" | "wide"; className?: string }) {
  return (
    <div className="flex min-h-dvh flex-col bg-window">
      <header className="flex h-14 shrink-0 items-center justify-between px-4 sm:px-6">
        <Brand />
        <PreferenceMenus />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-[calc(24px_+_env(safe-area-inset-bottom))] pt-2">
        <div className={cn("w-full animate-page-in", size === "compact" ? "max-w-[400px]" : "max-w-5xl", className)}>{children}</div>
      </main>
    </div>
  );
}
