import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronsUpDown } from "lucide-react";
import { useScrollLock } from "../../lib/hooks";
import { cn } from "../../lib/utils";

export type SelectOption<T extends string | number> = { value: T; label: string };

export interface SelectProps<T extends string | number> {
  /** Accessible name. The visible label comes from the surrounding Field. */
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  /** Shown when `value` is not among the options. */
  placeholder?: string;
  /** Adds a hidden input so native form submission carries the value. */
  name?: string;
  /** Shows a filter field at the top of the popup; useful for long option lists such as time zones. */
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Text shown when the search has no matches. */
  emptyLabel?: string;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

const EDGE = 8;
const GAP = 6;
const MIN_WIDTH = 200;
const MAX_HEIGHT = 288;

const sizes = {
  sm: "h-8 px-2.5 text-sm",
  md: "h-9 px-3 text-sm",
  lg: "h-11 px-3 text-base",
} as const;

type Placement = { left: number; width: number; top?: number; bottom?: number };

/**
 * Pop-up button with listbox semantics. The list is portaled and fixed to the trigger so
 * overflow on an ancestor can never clip it; it flips above when there is no room below.
 */
export function Select<T extends string | number>({
  label,
  value,
  options,
  onChange,
  placeholder,
  name,
  searchable = false,
  searchPlaceholder,
  emptyLabel,
  disabled = false,
  size = "md",
  className,
  id: idProp,
  ...aria
}: SelectProps<T>) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [query, setQuery] = useState("");
  const [placement, setPlacement] = useState<Placement | null>(null);

  const selectedIndex = options.findIndex((option) => option.value === value);
  const isPlaceholder = selectedIndex < 0;
  const selectedLabel = isPlaceholder ? (placeholder ?? String(value ?? "")) : options[selectedIndex].label;
  const normalizedQuery = query.trim().toLowerCase();
  const visibleOptions = searchable && normalizedQuery
    ? options.filter((option) => option.label.toLowerCase().includes(normalizedQuery))
    : options;

  useScrollLock(open);

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.max(rect.width, MIN_WIDTH);
    const left = Math.min(Math.max(EDGE, rect.left), Math.max(EDGE, window.innerWidth - width - EDGE));
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < MAX_HEIGHT + GAP && rect.top > spaceBelow;
    setPlacement(
      openUpward
        ? { left, width, bottom: window.innerHeight - rect.top + GAP }
        : { left, width, top: rect.bottom + GAP },
    );
  }, []);

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  // Keep the list glued to its trigger, close on a press outside, and own Escape so an
  // enclosing dialog survives it.
  useEffect(() => {
    if (!open) return;
    const onReposition = () => place();
    const onOutsidePress = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (rootRef.current?.contains(target) || listRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      event.preventDefault();
      close();
    };
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    document.addEventListener("pointerdown", onOutsidePress);
    window.addEventListener("keydown", onEscape, true);
    return () => {
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
      document.removeEventListener("pointerdown", onOutsidePress);
      window.removeEventListener("keydown", onEscape, true);
    };
  }, [open, place, close]);

  useEffect(() => {
    if (!open) return;
    const element = document.getElementById(`${id}-option-${activeIndex}`);
    if (element && typeof element.scrollIntoView === "function") element.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex, id]);

  useEffect(() => {
    if (!open || !searchable) return;
    searchRef.current?.focus();
  }, [open, searchable]);

  useEffect(() => {
    if (open) setActiveIndex(0);
  }, [normalizedQuery, open]);

  const openMenu = () => {
    if (disabled) return;
    setQuery("");
    setActiveIndex(Math.max(0, selectedIndex));
    setOpen(true);
  };

  const choose = (option: SelectOption<T> | undefined) => {
    if (!option) return;
    onChange(option.value);
    close();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (disabled) return;
    const lastIndex = visibleOptions.length - 1;
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
        event.preventDefault();
        if (!open) {
          openMenu();
          break;
        }
        setActiveIndex((current) => Math.min(Math.max(0, lastIndex), Math.max(0, current + (event.key === "ArrowDown" ? 1 : -1))));
        break;
      case "Home":
        if (open) {
          event.preventDefault();
          setActiveIndex(0);
        }
        break;
      case "End":
        if (open) {
          event.preventDefault();
          setActiveIndex(Math.max(0, lastIndex));
        }
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        if (open) choose(visibleOptions[activeIndex]);
        else openMenu();
        break;
      case "Tab":
        if (open) setOpen(false);
        break;
      default:
    }
  };

  return (
    <div ref={rootRef} className={cn("relative w-full", className)}>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        disabled={disabled}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={`${id}-listbox`}
        aria-activedescendant={open ? `${id}-option-${activeIndex}` : undefined}
        aria-invalid={aria["aria-invalid"]}
        aria-describedby={aria["aria-describedby"]}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onKeyDown}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-md bg-fill text-label transition-colors duration-150 ease-out",
          "hover:bg-fill-hover aria-expanded:bg-fill-hover disabled:pointer-events-none disabled:opacity-45",
          "[&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-tertiary",
          sizes[size],
          aria["aria-invalid"] && "ring-[3px] ring-danger/25",
        )}
      >
        <span className={cn("truncate", isPlaceholder && "text-tertiary")}>{selectedLabel}</span>
        <ChevronsUpDown aria-hidden />
      </button>

      {open && placement
        ? createPortal(
            <div
              ref={listRef}
              id={`${id}-listbox`}
              role="listbox"
              aria-label={label}
              style={{
                position: "fixed",
                left: placement.left,
                width: placement.width,
                top: placement.top,
                bottom: placement.bottom,
              }}
              onMouseDown={(event) => {
                if ((event.target as HTMLElement).tagName !== "INPUT") event.preventDefault();
              }}
              className={cn(
                "z-[85] max-h-[288px] animate-popover-in overflow-y-auto rounded-lg bg-elevated p-1 shadow-popover",
                placement.bottom !== undefined ? "origin-bottom" : "origin-top",
              )}
            >
              {searchable ? (
                <div className="sticky top-0 z-10 -mx-1 -mt-1 mb-1 border-b border-separator bg-elevated p-1.5">
                  <input
                    ref={searchRef}
                    type="text"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    onKeyDown={onKeyDown}
                    placeholder={searchPlaceholder ?? label}
                    aria-label={searchPlaceholder ?? label}
                    autoComplete="off"
                    spellCheck={false}
                    className="h-8 w-full rounded-sm bg-fill px-2 text-sm text-label outline-none placeholder:text-tertiary focus-visible:ring-[3px] focus-visible:ring-focus"
                  />
                </div>
              ) : null}
              {visibleOptions.length === 0 ? (
                <div className="px-2 py-4 text-center text-sm text-secondary">{emptyLabel ?? searchPlaceholder ?? label}</div>
              ) : (
                visibleOptions.map((option, index) => {
                  const selected = option.value === value;
                  const active = index === activeIndex;
                  return (
                    <div
                      key={String(option.value)}
                      id={`${id}-option-${index}`}
                      role="option"
                      aria-selected={selected}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => choose(option)}
                      className={cn(
                        "flex h-9 cursor-default select-none items-center justify-between gap-3 rounded-sm px-2 text-sm",
                        active ? "bg-accent text-on-accent" : "text-label",
                      )}
                    >
                      <span className="truncate">{option.label}</span>
                      {selected ? <Check className="size-4 shrink-0" aria-hidden /> : null}
                    </div>
                  );
                })
              )}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
