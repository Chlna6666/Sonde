// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  isUserOwnedApp,
  getUserPreferredAppId,
  setUserPreferredAppId,
  resolveInitialAppId,
  sortAppsForUser,
  formatAppOptions,
  setCreatedAppAsPreferred,
  type BaseApplication,
} from "./applicationPreferences";
import type { CurrentUser } from "./apiTypes";

describe("applicationPreferences", () => {
  const userA: CurrentUser = {
    id: "user-a",
    email: "a@test.com",
    username: "AdminA",
    locale: "zh-CN",
    roles: ["Admin"],
    csrfToken: "token",
  };

  const userB: CurrentUser = {
    id: "user-b",
    email: "b@test.com",
    username: "AdminB",
    locale: "zh-CN",
    roles: ["Admin"],
    csrfToken: "token",
  };

  const apps: BaseApplication[] = [
    { id: "app-shared", name: "Shared App", ownerUserId: null },
    { id: "app-a", name: "App of Admin A", ownerUserId: "user-a" },
    { id: "app-b", name: "App of Admin B", ownerUserId: "user-b" },
    { id: "app-a2", name: "Second App of Admin A", ownerUserId: "user-a" },
  ];

  beforeEach(() => {
    localStorage.clear();
  });

  describe("isUserOwnedApp", () => {
    it("identifies ownership correctly", () => {
      expect(isUserOwnedApp(apps[1], userA)).toBe(true);
      expect(isUserOwnedApp(apps[1], userB)).toBe(false);
      expect(isUserOwnedApp(apps[0], userA)).toBe(false);
      expect(isUserOwnedApp(apps[1], null)).toBe(false);
    });
  });

  describe("resolveInitialAppId", () => {
    it("defaults to user's first owned application when no preference is saved", () => {
      const resolvedForA = resolveInitialAppId(apps, userA);
      expect(resolvedForA).toBe("app-a");

      const resolvedForB = resolveInitialAppId(apps, userB);
      expect(resolvedForB).toBe("app-b");
    });

    it("falls back to allowAll when user owns no apps and allowAll is true", () => {
      const userC: CurrentUser = { ...userA, id: "user-c" };
      const resolved = resolveInitialAppId(apps, userC, { allowAll: true, allValue: "all" });
      expect(resolved).toBe("all");
    });

    it("falls back to apps[0] when user owns no apps and allowAll is false", () => {
      const userC: CurrentUser = { ...userA, id: "user-c" };
      const resolved = resolveInitialAppId(apps, userC);
      expect(resolved).toBe("app-shared");
    });

    it("respects explicitly passed query param if valid", () => {
      const resolved = resolveInitialAppId(apps, userA, { explicitId: "app-b" });
      expect(resolved).toBe("app-b");
    });

    it("prioritizes page-specific saved preference", () => {
      setUserPreferredAppId(userA, "app-a2", "sonde_explorer_app");
      const resolved = resolveInitialAppId(apps, userA, { pagePrefix: "sonde_explorer_app" });
      expect(resolved).toBe("app-a2");
    });

    it("prioritizes global preference if no page-specific preference is saved", () => {
      setUserPreferredAppId(userA, "app-a2", "sonde_preferred_app");
      const resolved = resolveInitialAppId(apps, userA);
      expect(resolved).toBe("app-a2");
    });

    it("ignores stale preferences of other users when current user owns applications", () => {
      // Stale preference pointing to user B's app
      setUserPreferredAppId(userA, "app-b", "sonde_explorer_app");
      setUserPreferredAppId(userA, "app-b", "sonde_preferred_app");
      const resolved = resolveInitialAppId(apps, userA, { pagePrefix: "sonde_explorer_app" });
      expect(resolved).toBe("app-a");
    });
  });

  describe("setCreatedAppAsPreferred", () => {
    it("sets the newly created app as preferred across all Sonde pages", () => {
      setCreatedAppAsPreferred(userA, "app-a2");
      expect(getUserPreferredAppId(userA, "sonde_preferred_app")).toBe("app-a2");
      expect(getUserPreferredAppId(userA, "sonde_overview_app")).toBe("app-a2");
      expect(getUserPreferredAppId(userA, "sonde_devices_app")).toBe("app-a2");
      expect(getUserPreferredAppId(userA, "sonde_explorer_app")).toBe("app-a2");
      expect(getUserPreferredAppId(userA, "sonde_alerts_app")).toBe("app-a2");
      expect(getUserPreferredAppId(userA, "sonde_migration_app")).toBe("app-a2");
    });
  });

  describe("sortAppsForUser", () => {
    it("places user-owned applications first", () => {
      const sortedForB = sortAppsForUser(apps, userB);
      expect(sortedForB[0].id).toBe("app-b");
    });

    it("sorts by newest createdAt descending within user-owned applications", () => {
      const datedApps: BaseApplication[] = [
        { id: "app-1", name: "Older App", ownerUserId: "user-a", createdAt: 1000 },
        { id: "app-2", name: "Newer App", ownerUserId: "user-a", createdAt: 2000 },
        { id: "app-other", name: "Other App", ownerUserId: "user-b", createdAt: 3000 },
      ];
      const sorted = sortAppsForUser(datedApps, userA);
      expect(sorted[0].id).toBe("app-2");
      expect(sorted[1].id).toBe("app-1");
      expect(sorted[2].id).toBe("app-other");
    });
  });

  describe("formatAppOptions", () => {
    it("formats options with '(我的应用)' for owned apps", () => {
      const options = formatAppOptions(apps, userA, { myAppLabel: "我的应用" });
      const optA = options.find((o) => o.value === "app-a");
      const optB = options.find((o) => o.value === "app-b");
      expect(optA?.label).toBe("App of Admin A (我的应用)");
      expect(optB?.label).toBe("App of Admin B");
    });

    it("supports prepending all option", () => {
      const options = formatAppOptions(apps, userA, {
        includeAll: true,
        allValue: "all",
        allLabel: "全部应用",
      });
      expect(options[0]).toEqual({ value: "all", label: "全部应用" });
    });
  });
});
