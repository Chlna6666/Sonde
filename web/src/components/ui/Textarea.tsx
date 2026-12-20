import type { ComponentPropsWithRef } from "react";
import { cn } from "../../lib/utils";

export interface TextareaProps extends ComponentPropsWithRef<"textarea"> {
  invalid?: boolean;
}

export function Textarea({ className, invalid, rows = 4, ...props }: TextareaProps) {
  return (
    <textarea
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cn(
        "w-full resize-y rounded-md bg-fill px-3 py-2 text-sm text-label outline-none transition-[background-color,box-shadow] duration-150 ease-out",
        "hover:bg-fill-hover focus:ring-[3px] focus:ring-accent/30 disabled:opacity-45 placeholder:text-tertiary",
        invalid && "ring-[3px] ring-danger/25",
        className,
      )}
      {...props}
    />
  );
}
