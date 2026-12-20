import { useLayoutEffect, useRef, type ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import { IconButton } from "./IconButton";

export type DialogSize = "sm" | "md" | "lg" | "xl";

const sizes: Record<DialogSize, string> = {
  sm: "sm:max-w-[420px]",
  md: "sm:max-w-[520px]",
  lg: "sm:max-w-[680px]",
  xl: "sm:max-w-[920px]",
};

export interface DialogProps {
  open?: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  size?: DialogSize;
  /** Trailing actions. Buttons go full width on phones. */
  footer?: ReactNode;
  /** When false, Escape and outside press do not close the dialog (in-flight mutations). */
  dismissible?: boolean;
  role?: "dialog" | "alertdialog";
  /** Renders only the surface and children (with a screen-reader title); used by command palettes. */
  bare?: boolean;
  className?: string;
  children: ReactNode;
}

/** Form controls that should receive focus first when a dialog opens. */
const FIRST_CONTROL = 'input:not([type="hidden"]):not([type="file"]), textarea, [role="combobox"]';

/**
 * Modal sheet: a bottom sheet on phones, centered above 640px. The header and footer stay
 * fixed; only the body scrolls. Focus is trapped and page scrolling is locked by Radix.
 *
 * Radix only knows about its own trigger, and these dialogs are opened from page state, so
 * focus is managed here: it lands on the first field (or an `autoFocus` element) and returns
 * to whatever had focus when the dialog opened.
 */
export function Dialog({
  open = true,
  onClose,
  title,
  description,
  size = "md",
  footer,
  dismissible = true,
  role = "dialog",
  bare = false,
  className,
  children,
}: DialogProps) {
  const { t } = useTranslation();
  const content = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);

  // Runs before Radix's effects move focus anywhere, so this is still the control that opened the dialog.
  useLayoutEffect(() => {
    if (open && !wasOpen.current) opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    wasOpen.current = open;
  }, [open]);

  const onOpenAutoFocus = (event: Event) => {
    event.preventDefault();
    const panel = content.current;
    if (!panel) return;
    // An element with autoFocus already has focus; otherwise go to the first field, or the panel itself.
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && focused !== document.body && panel.contains(focused)) return;
    (panel.querySelector<HTMLElement>(FIRST_CONTROL) ?? panel).focus();
  };

  const onCloseAutoFocus = (event: Event) => {
    event.preventDefault();
    const target = opener.current;
    // The opener can be gone (its row was removed) or never had focus (Safari mouse click);
    // the content column is then the nearest sensible place to continue.
    if (target?.isConnected) target.focus();
    else document.getElementById("main-content")?.focus();
  };

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!next && dismissible) onClose();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-scrim animate-overlay-in data-[state=closed]:animate-overlay-out" />
        <DialogPrimitive.Content
          ref={content}
          role={role}
          onOpenAutoFocus={onOpenAutoFocus}
          onCloseAutoFocus={onCloseAutoFocus}
          onEscapeKeyDown={(event) => {
            if (!dismissible) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (!dismissible) event.preventDefault();
          }}
          // Radix links the description when there is one; without it the id must not dangle.
          {...(description ? {} : { "aria-describedby": undefined })}
          className={cn(
            "fixed inset-x-0 bottom-0 z-[65] flex max-h-[90dvh] w-full flex-col rounded-t-xl bg-elevated shadow-popover outline-none",
            "animate-sheet-in data-[state=closed]:animate-sheet-out",
            "sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[calc(100vw-32px)] sm:max-h-[calc(100dvh-48px)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl",
            "sm:animate-popover-in sm:data-[state=closed]:animate-popover-out",
            sizes[size],
            className,
          )}
        >
          {bare ? (
            <>
              <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
              {description ? <DialogPrimitive.Description className="sr-only">{description}</DialogPrimitive.Description> : null}
              <div className="flex min-h-0 flex-1 flex-col">{children}</div>
            </>
          ) : (
            <>
              <div aria-hidden className="mx-auto mt-2 h-1 w-8 shrink-0 rounded-full bg-separator sm:hidden" />
              <div className="flex shrink-0 items-start gap-4 px-6 pb-2 pt-4 sm:pt-5">
                <div className="min-w-0 flex-1">
                  <DialogPrimitive.Title className="text-base font-semibold text-label">{title}</DialogPrimitive.Title>
                  {description ? (
                    <DialogPrimitive.Description className="mt-1 text-sm text-secondary">{description}</DialogPrimitive.Description>
                  ) : null}
                </div>
                {dismissible ? (
                  <DialogPrimitive.Close asChild>
                    <IconButton label={t("common.close")} icon={<X />} className="-mr-2" />
                  </DialogPrimitive.Close>
                ) : null}
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">{children}</div>
              {footer ? (
                <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-separator px-6 py-4 sm:flex-row sm:justify-end [&>*]:w-full sm:[&>*]:w-auto">
                  {footer}
                </div>
              ) : null}
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
