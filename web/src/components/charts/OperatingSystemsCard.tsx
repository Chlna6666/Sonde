import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { DistributionItem } from "../../lib/apiTypes";
import { SegmentedControl } from "../ui/SegmentedControl";
import { PlatformIcon, getPlatformColor, getPlatformFamily } from "../PlatformIcon";
import { ChartCard, ChartEmpty } from "./ChartPrimitives";
import { DistributionList } from "./DistributionList";

export interface OperatingSystemsCardProps {
  title: ReactNode;
  description?: ReactNode;
  operatingSystems?: ReadonlyArray<DistributionItem>;
  /** Platform families present in the data; drives the filter. */
  osFamilies?: ReadonlyArray<DistributionItem>;
  height?: number;
  className?: string;
}

/** Every reported operating system as ranked bars, narrowed to one platform family at a time. */
export function OperatingSystemsCard({
  title,
  description,
  operatingSystems = [],
  osFamilies = [],
  height = 280,
  className,
}: OperatingSystemsCardProps) {
  const { t } = useTranslation();
  const [family, setFamily] = useState("all");

  const rows = operatingSystems.filter((os) => family === "all" || getPlatformFamily(os.name) === family.toLowerCase());
  const options = [
    { value: "all", label: t("builds.allSystems") },
    ...osFamilies
      .filter((item) => item.name && item.name.toLowerCase() !== "unknown")
      .map((item) => ({ value: item.name.toLowerCase(), label: item.name })),
  ];

  return (
    <ChartCard
      title={title}
      description={description}
      className={className}
      actions={options.length > 2 ? <SegmentedControl size="sm" label={t("builds.filter")} value={family} onChange={setFamily} options={options} /> : undefined}
    >
      {rows.length === 0 ? (
        <ChartEmpty label={t("charts.noOS")} height={Math.min(height, 200)} />
      ) : (
        <DistributionList
          items={rows}
          platformIcons
          colorOf={(item) => getPlatformColor(item.name)}
          maxHeight={height}
        />
      )}
    </ChartCard>
  );
}
