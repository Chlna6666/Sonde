import { Check, Copy } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCopy } from "../../lib/hooks";
import { cn } from "../../lib/utils";
import { IconButton } from "./IconButton";

export interface CopyButtonProps {
  /** Text placed on the clipboard. */
  value: string;
  /** Accessible name of the control; defaults to the shared "Copy" label. */
  label?: string;
  size?: "sm" | "md" | "lg";
  variant?: "plain" | "secondary" | "danger";
  className?: string;
}

/** Copies `value` and answers with a check mark for a moment. */
export function CopyButton({ value, label, size = "md", variant = "plain", className }: CopyButtonProps) {
  const { t } = useTranslation();
  const { copied, copy } = useCopy();
  return (
    <IconButton
      size={size}
      variant={variant}
      className={className}
      label={copied ? t("common.copied") : (label ?? t("common.copy"))}
      icon={copied ? <Check className="text-success" /> : <Copy />}
      onClick={() => void copy(value)}
    />
  );
}
