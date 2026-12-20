import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, test, vi } from "vitest";
import { OverviewPage } from "./OverviewPage";

// The server returns overview counters at the top level (no nested `overview` object);
// this regression test renders the page against that exact shape.
const mocks = vi.hoisted(() => ({
  paths: [] as string[],
  overview: {
    applications: 2,
    events24h: 123,
    metrics24h: 45,
    logs24h: 67,
    errors24h: 3,
    activeUsers24h: 7,
    totalUsers: 42,
    dau: 5,
    wau: 16,
    mau: 21,
    activity: {
      summary: {
        activeMillis: 0,
        lifetimeActiveMillis: 0,
        sessions: 0,
        lifetimeSessions: 0,
        measuredDevices: 0,
        measurementCoveragePct: 100,
        averageSessionMillis: 0,
        averageActiveMillisPerDevice: 0,
        stickinessPct: 0,
      },
      trend: [],
    },
    growth: { eventsGrowthPct: 4.5, usersGrowthPct: null, newUsers: 1, returningUsers: 2 },
    trend: [],
    userGrowth: [],
    versionTimeline: [],
    versionSeries: [],
    appVersions: [],
    osFamilies: [],
    operatingSystems: [],
    buildDistribution: [],
    systemLanguages: [],
  },
}));

vi.mock("../lib/api", () => ({
  api: vi.fn(async (path: string) => {
    mocks.paths.push(path);
    if (path === "/api/v1/auth/me") {
      return {
        id: "user-1",
        email: "aria@example.com",
        username: "aria",
        locale: "en",
        roles: ["Super Admin"],
        csrfToken: "csrf",
        totpEnabled: false,
        isUnscopedAdmin: true,
      };
    }
    if (path === "/api/v1/admin/applications") {
      return [{ id: "app-1", name: "Flight Deck", slug: "flight-deck", retentionDays: 365, ownerUserId: "user-1", createdAt: 1 }];
    }
    if (path.startsWith("/api/v1/admin/applications/") && path.endsWith("/environments")) {
      return [{ id: "env-1", applicationId: "app-1", name: "Production", slug: "production" }];
    }
    if (path.startsWith("/api/v1/admin/overview")) return mocks.overview;
    throw new Error(`unexpected request ${path}`);
  }),
  errorMessage: (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message : fallback),
}));

beforeEach(() => {
  mocks.paths.length = 0;
});

test("overview tiles read the flat /admin/overview response", async () => {
  render(
    <MemoryRouter>
      <OverviewPage />
    </MemoryRouter>,
  );

  expect(await screen.findByText("42")).toBeInTheDocument();
  expect(screen.getByText("42").parentElement).toHaveTextContent("Total Users");
  expect(screen.getByText("123").parentElement).toHaveTextContent("Events, Last 24h");
  expect(screen.getByText("21").parentElement).toHaveTextContent("Monthly Active");
  expect(mocks.paths.some((path) => path.startsWith("/api/v1/admin/overview"))).toBe(true);
});
