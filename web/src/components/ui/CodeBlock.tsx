import type { ReactNode } from "react";
import { cn } from "../../lib/utils";
import { CopyButton } from "./CopyButton";

export interface CodeBlockProps {
  /** File name or caption shown in the header. */
  title?: ReactNode;
  code: string;
  className?: string;
}

/** Read-only snippet with a copy control. Text is selectable; nothing executes. */
export function CodeBlock({ title, code, className }: CodeBlockProps) {
  return (
    <div className={cn("overflow-hidden rounded-lg border border-border bg-code", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-border py-1 pl-4 pr-1">
        <span className="min-w-0 truncate font-mono text-xs text-secondary">{title}</span>
        <CopyButton size="sm" value={code} />
      </div>
      <pre className="overflow-x-auto px-4 py-3 font-mono text-xs leading-relaxed text-label">
        <code>{code}</code>
      </pre>
    </div>
  );
}
