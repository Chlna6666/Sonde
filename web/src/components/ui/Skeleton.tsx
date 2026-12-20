import type { ComponentPropsWithRef } from "react";
import { cn } from "../../lib/utils";

/** Quiet placeholder that holds the layout while data loads. */
export function Skeleton({ className, ...props }: ComponentPropsWithRef<"div">) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-fill", className)} {...props} />;
}
