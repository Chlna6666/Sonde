import { AppWindow, BellRing, DatabaseZap, Gauge, HardDrive, MonitorSmartphone, Search, Settings, Users, type LucideIcon } from "lucide-react";

/** Translation keys of the destinations; typed so a missing label fails to compile. */
export type NavigationLabelKey =
  | "nav.overview"
  | "nav.applications"
  | "nav.devices"
  | "nav.explorer"
  | "nav.alerts"
  | "nav.migration"
  | "nav.access"
  | "nav.backup"
  | "nav.settings";

export interface NavigationItem {
  to: string;
  labelKey: NavigationLabelKey;
  icon: LucideIcon;
  /** Extra path prefixes that belong to this destination. */
  aliases?: readonly string[];
}

export interface NavigationGroup {
  labelKey?: "nav.groupTelemetry" | "nav.groupOperations" | "nav.groupAdministration";
  items: NavigationItem[];
}

/** Sidebar order: the overview first, then telemetry, operations, administration. */
export const navigation = [
  { labelKey: undefined, items: [{ to: "/", labelKey: "nav.overview", icon: Gauge }] },
  {
    labelKey: "nav.groupTelemetry",
    items: [
      { to: "/applications", labelKey: "nav.applications", icon: AppWindow },
      { to: "/devices", labelKey: "nav.devices", icon: MonitorSmartphone },
      { to: "/explorer", labelKey: "nav.explorer", icon: Search, aliases: ["/logs"] },
    ],
  },
  {
    labelKey: "nav.groupOperations",
    items: [
      { to: "/alerts", labelKey: "nav.alerts", icon: BellRing },
      { to: "/migration", labelKey: "nav.migration", icon: DatabaseZap },
    ],
  },
  {
    labelKey: "nav.groupAdministration",
    items: [
      { to: "/access", labelKey: "nav.access", icon: Users },
      { to: "/backup", labelKey: "nav.backup", icon: HardDrive },
      { to: "/settings", labelKey: "nav.settings", icon: Settings },
    ],
  },
] as const satisfies readonly NavigationGroup[];


export const allDestinations: NavigationItem[] = navigation.reduce<NavigationItem[]>((items, group) => [...items, ...group.items], []);

/** Destinations that get a tab on phones. Everything else lives in "More". */
const tabPaths: readonly string[] = ["/", "/applications", "/explorer", "/alerts"];

export const tabDestinations: NavigationItem[] = allDestinations.filter((item) => tabPaths.includes(item.to));

export const moreDestinations: NavigationItem[] = allDestinations.filter((item) => !tabPaths.includes(item.to));

export function isDestinationActive(pathname: string, item: NavigationItem): boolean {
  return [item.to, ...(item.aliases ?? [])].some((prefix) =>
    prefix === "/" ? pathname === "/" : pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function findActiveItem(pathname: string): NavigationItem | undefined {
  return allDestinations.find((item) => isDestinationActive(pathname, item));
}
