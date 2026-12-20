import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import { IconButton } from "./IconButton";

export interface PaginationProps {
  page: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  /** Leading text such as the total count. */
  summary?: ReactNode;
  loading?: boolean;
  className?: string;
}

/** Previous / next paging for APIs that only tell us whether more rows exist. */
export function Pagination({
  page,
  hasPrevious,
  hasNext,
  onPrevious,
  onNext,
  summary,
  loading = false,
  className,
}: PaginationProps) {
  const { t } = useTranslation();
  return (
    <div className={cn("flex items-center justify-between gap-4 px-4 py-2", className)}>
      <span className="text-xs text-secondary tabular-nums">{summary}</span>
      <div className="flex items-center gap-1">
        <IconButton size="sm" label={t("common.previous")} icon={<ChevronLeft />} disabled={!hasPrevious || loading} onClick={onPrevious} />
        <span className="min-w-12 text-center text-xs text-secondary tabular-nums">{t("common.pageN", { page })}</span>
        <IconButton size="sm" label={t("common.next")} icon={<ChevronRight />} disabled={!hasNext || loading} onClick={onNext} />
      </div>
    </div>
  );
}
