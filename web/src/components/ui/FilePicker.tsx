import { useRef, useState, type ReactNode } from "react";
import { FileUp } from "lucide-react";
import { formatBytes } from "../../lib/format";
import { cn } from "../../lib/utils";

export interface FilePickerProps {
  /** Call to action before a file is chosen. */
  label: ReactNode;
  hint?: ReactNode;
  accept?: string;
  /** The selected file, echoed back so the picker can show what will be uploaded. */
  file?: { name: string; size: number } | null;
  onFile: (file: File) => void;
  className?: string;
}

/** Drop target that is also a button: click to browse, or drop a file on it. */
export function FilePicker({ label, hint, accept, file, onFile, className }: FilePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  return (
    <label
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const dropped = event.dataTransfer?.files?.[0];
        if (dropped) onFile(dropped);
      }}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-separator px-4 py-8 text-center transition-colors duration-150 ease-out",
        "hover:border-accent hover:bg-accent-subtle has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-focus",
        dragging && "border-accent bg-accent-subtle",
        className,
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(event) => {
          const chosen = event.target.files?.[0];
          if (chosen) onFile(chosen);
        }}
      />
      <FileUp aria-hidden className="size-6 text-secondary" />
      <span className="max-w-full truncate text-sm font-medium text-label">{file ? file.name : label}</span>
      <span className="text-xs text-secondary">{file ? formatBytes(file.size) : hint}</span>
    </label>
  );
}
