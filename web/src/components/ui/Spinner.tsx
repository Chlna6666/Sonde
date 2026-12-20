import { LoaderCircle } from "lucide-react";
import { cn } from "../../lib/utils";

/** Inline progress indicator for regions that are waiting on the server. */
export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle aria-hidden className={cn("size-4 animate-spin text-secondary", className)} />;
}
