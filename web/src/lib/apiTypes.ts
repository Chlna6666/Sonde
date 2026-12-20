/**
 * Shared API response shapes. Pages import from here instead of redeclaring
 * subsets, so a field is typed once for every consumer.
 */

export type Role = "User" | "Admin" | "Super Admin";

export type CurrentUser = {
  id: string;
  email: string;
  username: string;
  locale: string;
  roles: Role[];
  csrfToken: string;
  totpEnabled?: boolean;
  isUnscopedAdmin?: boolean;
};

export type Application = {
  id: string;
  name: string;
  slug: string;
  retentionDays: number;
  ownerUserId?: string | null;
  isPublic?: boolean;
  description?: string | null;
  githubUrl?: string | null;
  websiteUrl?: string | null;
  customHeader?: string | null;
  createdAt: number;
};

export type Environment = {
  id: string;
  applicationId?: string;
  name: string;
  slug?: string;
};

export type ApiKey = {
  id: string;
  applicationId: string;
  environmentId: string;
  environmentName: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  expiresAt?: number | null;
  lastUsedAt?: number | null;
  revokedAt?: number | null;
  createdAt: number;
  isActive: boolean;
};

export type AppRole = "Manager" | "Analyst" | "Viewer";

export type AppMember = {
  userId: string;
  username: string;
  email: string;
  role: string;
  grantedAt: number;
};

export type UserSummary = {
  id: string;
  email: string;
  username: string;
  locale: string;
  active: boolean;
  createdAt: number;
  roles: string[];
  assignedAppCount: number;
};

export type VersionShare = { version: string; count: number; percentage: number };

export type VersionTimelinePoint = {
  bucket: string;
  totalEvents: number;
  versions: VersionShare[];
};

export type UserGrowthPoint = {
  bucket: string;
  newUsers: number;
  cumulativeUsers: number;
  activeUsers: number;
};

export type GrowthMetrics = {
  eventsGrowthPct: number | null;
  usersGrowthPct: number | null;
  newUsers: number;
  returningUsers: number;
};

export type DistributionItem = { name: string; count: number; percentage: number };

export type VersionSeries = {
  version: string;
  totalCount: number;
  data: Array<{ day: string; count: number }>;
};

export type ActivityPoint = {
  bucket: string;
  activeUsers: number;
  activeMillis: number;
  sessions: number;
  averageSessionMillis: number;
  cumulativeActiveMillis: number;
  cumulativeSessions: number;
  lifetimeCumulativeActiveMillis: number;
  lifetimeCumulativeSessions: number;
};

export type ActivityStats = {
  summary: {
    activeMillis: number;
    lifetimeActiveMillis: number;
    sessions: number;
    lifetimeSessions: number;
    measuredDevices: number;
    measurementCoveragePct: number;
    averageSessionMillis: number;
    averageActiveMillisPerDevice: number;
    stickinessPct: number;
  };
  trend: ActivityPoint[];
};

type StatsBase = {
  growth: GrowthMetrics;
  trend: Array<{ day: string; events: number; users: number }>;
  userGrowth: UserGrowthPoint[];
  versionTimeline: VersionTimelinePoint[];
  versionSeries: VersionSeries[];
  buildDistribution: DistributionItem[];
  appVersions: DistributionItem[];
  osFamilies: DistributionItem[];
  operatingSystems: DistributionItem[];
  systemLanguages: DistributionItem[];
};

type StatsOverview = {
  totalEvents: number;
  activeUsers: number;
  totalErrors: number;
  avgDailyEvents: number;
  totalUsers: number;
  dau: number;
  wau: number;
  mau: number;
};

export type ApplicationStats = StatsBase & {
  overview: StatsOverview;
  activity: ActivityStats;
};

export type OverviewStats = StatsBase & {
  applications: number;
  events24h: number;
  metrics24h: number;
  logs24h: number;
  errors24h: number;
  activeUsers24h: number;
  totalUsers: number;
  dau: number;
  wau: number;
  mau: number;
  activity: ActivityStats;
};

export type PublicAppStats = StatsBase & {
  overview: StatsOverview;
};

export type PublicApplication = Pick<Application, "id" | "name" | "slug" | "isPublic" | "description" | "githubUrl" | "websiteUrl" | "customHeader" | "createdAt"> & {
  stats: PublicAppStats;
};

export type DeviceStatus = "active" | "recent" | "offline";
export type RiskLevel = "low" | "medium" | "high" | "critical";

export type Device = {
  id: string;
  environmentId: string;
  status: DeviceStatus;
  riskScore: number;
  riskLevel: RiskLevel;
  lastSeenAt: number;
  lastEventAt?: number | null;
  lastMetricAt?: number | null;
  lastLogAt?: number | null;
  lastErrorAt?: number | null;
  sessionId?: string | null;
  appVersion?: string | null;
  os?: string | null;
  systemLanguage?: string | null;
  architecture?: string | null;
  eventItems: number;
  metricItems: number;
  logItems: number;
  errorItems: number;
  sessionChanges: number;
  appVersionChanges: number;
  osChanges: number;
  anomalyReasons: string[];
  lastAnomalyAt?: number | null;
};

export type DevicePage = {
  items: Device[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
  summary: {
    total: number;
    active: number;
    recent: number;
    offline: number;
    highRisk: number;
    critical: number;
  };
};

export type ExplorerKind = "events" | "metrics" | "logs";

export type ExplorerRecord = Record<string, unknown> & { id: string; timestamp: number };

export type ExplorerPage = { items: ExplorerRecord[]; page: number; pageSize: number; hasMore: boolean };

export type CleanInvalidPreview = {
  invalidEvents: number;
  invalidDimensions: number;
  invalidMetrics: number;
  invalidLogs: number;
  invalidDevices: number;
  totalInvalid: number;
  samples: Array<{ kind: string; id: string; reason: string; detail?: string | null }>;
};

export type AlertSource = "event_count" | "metric_average" | "metric_sum" | "log_count" | "missing_data" | "change_rate";
export type AlertOperator = "greater_than" | "greater_or_equal" | "less_than" | "less_or_equal" | "equal";

export type AlertExpression = {
  source: AlertSource;
  operator: AlertOperator;
  threshold: number;
  windowMinutes: number;
  consecutiveHits: number;
  filters: Array<{ field: string; value: string }>;
};

export type AlertRule = {
  id: string;
  applicationId: string;
  name: string;
  sourceKind: string;
  query: AlertExpression;
  windowMinutes: number;
  cooldownSeconds: number;
  lastState: string;
  enabled: boolean;
};

export type NotificationChannel = {
  id: string;
  name: string;
  kind: string;
  config: { url?: string; [key: string]: unknown };
  enabled: boolean;
  createdAt: number;
};

export type AlertDelivery = {
  id: string;
  ruleId: string;
  ruleName?: string;
  channelId: string;
  channelName?: string;
  status: string;
  attempts: number;
  lastError?: string;
  createdAt: number;
};

export type D1Preview = {
  sourceHash: string;
  rows: number;
  valid: number;
  duplicates: number;
  rejected: number;
  firstDay?: string;
  lastDay?: string;
  appVersions: Record<string, number>;
  operatingSystems: Record<string, number>;
};

export type ImportRun = {
  id: string;
  sourceHash: string;
  applicationId: string;
  environmentId: string;
  status: string;
  inserted: number;
  deduped: number;
  rejected: number;
  createdAt: number;
};

export type ImportResult = { run: ImportRun; alreadyImported: boolean };

export type SystemSettings = {
  timezone: string;
  locale: string;
  secureCookie: boolean;
  serverTime: number;
  version?: string;
  databaseBackend?: string;
};

export type AuditLog = {
  id: string;
  actorUserId?: string;
  actorUsername?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  metadata: unknown;
  createdAt: number;
};

export type AuditLogPage = { items: AuditLog[]; page: number; pageSize: number; hasMore: boolean };

export type BackupManifest = {
  formatVersion: string;
  backupType: string;
  exportedAt: number;
  serverVersion: string;
  passwordPepperId: string;
  containsSecrets: boolean;
  totpSecretsIncluded: boolean;
  ephemeralAuthStateIncluded: boolean;
  generatedRollupsIncluded: boolean;
};

export type RestoreResponse = { ok: boolean; restoredRecords: number; formatVersion: string };
