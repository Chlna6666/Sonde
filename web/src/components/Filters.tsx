import { Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Environment } from "../lib/apiTypes";
import { formatAppOptions } from "../lib/applicationPreferences";
import { ALL_APPLICATIONS, type useApplicationScope } from "../lib/hooks";
import { cn } from "../lib/utils";
import { IconButton } from "./ui/IconButton";
import { Input } from "./ui/Input";
import { Select } from "./ui/Select";

type Scope = ReturnType<typeof useApplicationScope>;

interface ApplicationFilterProps {
  scope: Scope;
  /** Adds an "all applications" choice in front; also its label. */
  allLabel?: string;
  className?: string;
}

/** Chooses the application a page is scoped to. The user's own applications are listed first. */
export function ApplicationFilter({ scope, allLabel, className }: ApplicationFilterProps) {
  const { t } = useTranslation();
  const myAppLabel = t("common.myApp");
  const options = allLabel
    ? formatAppOptions(scope.applications, scope.user, { myAppLabel, includeAll: true, allValue: ALL_APPLICATIONS, allLabel })
    : formatAppOptions(scope.applications, scope.user, { myAppLabel });

  return (
    <Select
      label={t("common.application")}
      value={scope.applicationId}
      onChange={scope.selectApplication}
      options={options}
      placeholder={t("common.loading")}
      disabled={scope.loading || scope.applications.length === 0}
      className={className}
    />
  );
}

interface EnvironmentFilterProps {
  environments: ReadonlyArray<Environment>;
  /** Empty string means every environment. */
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

/** Hidden while an application has at most one environment, where the choice would be meaningless. */
export function EnvironmentFilter({ environments, value, onChange, className }: EnvironmentFilterProps) {
  const { t } = useTranslation();
  if (environments.length <= 1) return null;

  return (
    <Select<string>
      label={t("common.environment")}
      value={value}
      onChange={onChange}
      options={[{ value: "", label: t("common.allEnvironments") }, ...environments.map((item) => ({ value: item.id, label: item.name }))]}
      className={className}
    />
  );
}

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

/** Text filter with a clear control. Pair with `useDebouncedValue` before querying the server. */
export function SearchField({ value, onChange, placeholder, className }: SearchFieldProps) {
  const { t } = useTranslation();
  return (
    <Input
      type="text"
      inputMode="search"
      autoComplete="off"
      spellCheck={false}
      aria-label={t("common.search")}
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      leading={<Search />}
      trailing={
        value ? (
          <IconButton tabIndex={-1} size="sm" label={t("common.clear")} icon={<X />} onClick={() => onChange("")} />
        ) : undefined
      }
      className={cn("max-w-sm", className)}
    />
  );
}
