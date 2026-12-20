import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { AppWindow, Plus, Search, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useApplications } from "../../lib/hooks";
import { cn } from "../../lib/utils";
import { Dialog } from "../ui/Dialog";
import { allDestinations } from "./navigation";

/** Shortcut hint shown on the sidebar trigger and in the palette footer. */
export function commandShortcutLabel(): string {
  if (typeof navigator === "undefined") return "Ctrl K";
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform) ? "⌘K" : "Ctrl K";
}

type CommandGroupKey = "command.groupPages" | "command.groupApplications" | "command.groupActions";

interface CommandEntry {
  id: string;
  label: string;
  hint?: string;
  icon: LucideIcon;
  action: () => void;
}

interface CommandGroup {
  key: CommandGroupKey;
  entries: CommandEntry[];
}

const kbdClass =
  "inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded border border-border bg-fill px-1 font-sans text-caption text-tertiary";

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Keyboard-first jump menu (Ctrl/⌘+K), modelled on command palettes in developer consoles:
 * one input, grouped destinations, arrow-key selection and Enter to open.
 */
export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { applications } = useApplications();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
  }, [open]);

  const groups = useMemo<CommandGroup[]>(
    () => [
      {
        key: "command.groupPages",
        entries: allDestinations.map((item) => ({
          id: `page:${item.to}`,
          label: t(item.labelKey),
          icon: item.icon,
          action: () => navigate(item.to),
        })),
      },
      {
        key: "command.groupApplications",
        entries: applications.map((application) => ({
          id: `app:${application.id}`,
          label: application.name,
          hint: application.slug,
          icon: AppWindow,
          action: () => navigate(`/applications/${encodeURIComponent(application.id)}`),
        })),
      },
      {
        key: "command.groupActions",
        entries: [
          {
            id: "action:new-application",
            label: t("command.newApplication"),
            icon: Plus,
            action: () => navigate("/applications?new=1"),
          },
        ],
      },
    ],
    [applications, navigate, t],
  );

  const normalizedQuery = query.trim().toLowerCase();
  const visibleGroups = groups
    .map((group) => ({
      ...group,
      entries: normalizedQuery
        ? group.entries.filter(
            (entry) =>
              entry.label.toLowerCase().includes(normalizedQuery) ||
              entry.hint?.toLowerCase().includes(normalizedQuery),
          )
        : group.entries,
    }))
    .filter((group) => group.entries.length > 0);
  const flat = visibleGroups.flatMap((group) => group.entries);
  const indexById = new Map(flat.map((entry, index) => [entry.id, index]));
  const activeEntry = flat[Math.min(activeIndex, Math.max(0, flat.length - 1))];

  function run(entry: CommandEntry | undefined) {
    if (!entry) return;
    onClose();
    entry.action();
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (flat.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current) => (current + step + flat.length) % flat.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      run(activeEntry);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={t("command.title")} size="md" bare className="sm:max-w-[560px]">
      <div className="flex shrink-0 items-center gap-3 border-b border-separator px-4">
        <Search aria-hidden className="size-4 shrink-0 text-tertiary" />
        <input
          type="text"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={onInputKeyDown}
          placeholder={t("command.placeholder")}
          aria-label={t("command.placeholder")}
          role="combobox"
          aria-expanded="true"
          aria-controls="command-list"
          aria-activedescendant={activeEntry ? `command-option-${indexById.get(activeEntry.id) ?? 0}` : undefined}
          autoComplete="off"
          spellCheck={false}
          autoFocus
          className="h-12 min-w-0 flex-1 bg-transparent text-base text-label outline-none placeholder:text-tertiary"
        />
        <kbd className={kbdClass}>Esc</kbd>
      </div>
      <div
        id="command-list"
        role="listbox"
        aria-label={t("command.title")}
        className="min-h-0 flex-1 overflow-y-auto p-2"
      >
        {flat.length === 0 ? (
          <p className="px-3 py-10 text-center text-sm text-secondary">{t("command.empty")}</p>
        ) : (
          visibleGroups.map((group) => (
            <div key={group.key} role="group" aria-label={t(group.key)} className="mb-1 last:mb-0">
              <div className="px-2.5 pb-1 pt-2 text-caption font-semibold text-tertiary">{t(group.key)}</div>
              {group.entries.map((entry) => {
                const index = indexById.get(entry.id) ?? 0;
                const active = index === activeIndex;
                const Icon = entry.icon;
                return (
                  <div
                    key={entry.id}
                    id={`command-option-${index}`}
                    role="option"
                    aria-selected={active}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => run(entry)}
                    className={cn(
                      "flex h-10 cursor-default select-none items-center gap-3 rounded-md px-2.5 text-sm",
                      active ? "bg-accent text-on-accent" : "text-label",
                    )}
                  >
                    <Icon aria-hidden className={cn("size-4 shrink-0", active ? "text-on-accent" : "text-tertiary")} />
                    <span className="min-w-0 flex-1 truncate">{entry.label}</span>
                    {entry.hint ? (
                      <span className={cn("truncate text-xs", active ? "text-on-accent/80" : "text-tertiary")}>
                        {entry.hint}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
      <div className="flex shrink-0 items-center gap-4 border-t border-separator px-4 py-2 text-caption text-tertiary">
        <span className="inline-flex items-center gap-1.5">
          <kbd className={kbdClass}>↑↓</kbd>
          {t("command.hintNavigate")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <kbd className={kbdClass}>↵</kbd>
          {t("command.hintOpen")}
        </span>
        <span className="ml-auto hidden items-center gap-1.5 sm:inline-flex">
          <kbd className={kbdClass}>Esc</kbd>
          {t("command.hintClose")}
        </span>
      </div>
    </Dialog>
  );
}
