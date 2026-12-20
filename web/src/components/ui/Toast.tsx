import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { cn } from "../../lib/utils";

type ToastTone = "success" | "error" | "info";

export interface ToastInput {
  tone?: ToastTone;
  message: string;
}

type ShownToast = Required<ToastInput> & { epoch: number };
type ShowToast = (toast: ToastInput) => void;

const ToastContext = createContext<ShowToast>(() => {});
const DISMISS_AFTER = 3500;

/**
 * One transient toast above the content. A new toast replaces the current one by bumping
 * the epoch, so a stale timer can never clear the newer message.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ShownToast | null>(null);
  const epoch = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  const show = useCallback<ShowToast>((next) => {
    epoch.current += 1;
    setToast({ tone: "info", ...next, epoch: epoch.current });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), DISMISS_AFTER);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast ? createPortal(<ToastViewport toast={toast} />, document.body) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const show = useContext(ToastContext);
  return {
    show,
    error: (message: string) => show({ tone: "error", message }),
    success: (message: string) => show({ tone: "success", message }),
    info: (message: string) => show({ tone: "info", message }),
  };
}

const toneStyles: Record<ToastTone, string> = {
  error: "text-danger",
  success: "text-success",
  info: "text-accent",
};

const toneIcons: Record<ToastTone, typeof Info> = {
  error: CircleAlert,
  success: CircleCheck,
  info: Info,
};

function ToastViewport({ toast }: { toast: ShownToast }) {
  const Icon = toneIcons[toast.tone];
  return (
    <div
      className={cn(
        "pointer-events-none fixed inset-x-0 z-[95] flex justify-center px-4",
        "bottom-[calc(var(--tabbar-height)_+_env(safe-area-inset-bottom)_+_12px)] lg:bottom-6",
      )}
    >
      <div
        key={toast.epoch}
        role={toast.tone === "error" ? "alert" : "status"}
        className="pointer-events-auto flex h-10 max-w-md animate-toast-in items-center gap-2 rounded-full bg-elevated pl-3 pr-4 text-sm text-label shadow-popover"
      >
        <Icon aria-hidden className={cn("size-4 shrink-0", toneStyles[toast.tone])} />
        <span className="truncate">{toast.message}</span>
      </div>
    </div>
  );
}
