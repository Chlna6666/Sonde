import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { monogram } from "../../lib/format";
import { cn } from "../../lib/utils";
import { CopyButton } from "./CopyButton";

/** Neutral monogram for a person. Color is never used to distinguish people. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-fill text-xs font-semibold text-label", className)}
    >
      {monogram(name)}
    </span>
  );
}

/** Application tile: the first letters of its name on a tonal squircle. */
export function AppIcon({ name, size = "md", className }: { name: string; size?: "sm" | "md" | "lg"; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[22%] bg-fill font-semibold text-label",
        size === "sm" ? "size-8 text-xs" : size === "lg" ? "size-14 text-xl" : "size-10 text-sm",
        className,
      )}
    >
      {monogram(name)}
    </span>
  );
}

export interface KeyRevealProps {
  label: ReactNode;
  /** Shown once; the server keeps only a hash. */
  value: string;
  /** Why this must be copied now. */
  hint: ReactNode;
}

/** A secret the server will never show again, with the copy action next to it. */
export function KeyReveal({ label, value, hint }: KeyRevealProps) {
  return (
    <div role="status" className="rounded-lg border border-border bg-fill p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-label">{label}</span>
        <CopyButton size="sm" variant="secondary" value={value} />
      </div>
      <code className="mt-3 block select-all break-all font-mono text-sm text-label">{value}</code>
      <p className="mt-3 flex items-start gap-1.5 text-xs text-warning">
        <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        <span>{hint}</span>
      </p>
    </div>
  );
}
