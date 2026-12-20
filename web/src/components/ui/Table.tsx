import type { ComponentPropsWithRef } from "react";
import { cn } from "../../lib/utils";

export interface TableProps extends ComponentPropsWithRef<"table"> {
  /** Draws no surface of its own: for a table placed directly on a card. */
  bare?: boolean;
}

/** Table on a card surface. The wrapper scrolls horizontally on narrow screens. */
export function Table({ className, bare = false, ...props }: TableProps) {
  return (
    <div className={cn("relative w-full overflow-auto", !bare && "rounded-lg border border-border bg-card")}>
      <table className={cn("w-full caption-bottom text-sm", className)} {...props} />
    </div>
  );
}

export function TableHeader({ className, ...props }: ComponentPropsWithRef<"thead">) {
  return <thead className={cn("sticky top-0 z-10 bg-card text-left [&_tr]:border-b [&_tr]:border-separator", className)} {...props} />;
}

export function TableBody({ className, ...props }: ComponentPropsWithRef<"tbody">) {
  return <tbody className={cn("[&_tr:last-child]:border-0", className)} {...props} />;
}

export function TableRow({ className, ...props }: ComponentPropsWithRef<"tr">) {
  return (
    <tr
      className={cn("border-b border-separator transition-colors duration-150 ease-out hover:bg-hover data-[state=selected]:bg-accent-subtle", className)}
      {...props}
    />
  );
}

export function TableHead({ className, ...props }: ComponentPropsWithRef<"th">) {
  return (
    <th
      className={cn("h-10 whitespace-nowrap px-4 text-left align-middle text-xs font-medium text-secondary", className)}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }: ComponentPropsWithRef<"td">) {
  return <td className={cn("px-4 py-3 align-middle text-label", className)} {...props} />;
}
