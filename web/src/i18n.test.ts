import { describe, it, expect } from "vitest";
import i18n, { initI18n } from "./i18n";
import enJson from "./locales/en.json";
import zhJson from "./locales/zh-CN.json";

// "{{name}}" and formatted values such as "{{count, number}}" / "{{count, compact}}".
const placeholder = /{{\s*([a-zA-Z0-9_]+)(?:\s*,\s*[a-z]+)?\s*}}/g;
const placeholders = (text: string) => [...text.matchAll(placeholder)].map((match) => match[1]).sort();

describe("i18n dynamic loading & JSON locales", () => {
  it("should have identical key sets between zh-CN and en JSON files", () => {
    const enKeys = Object.keys(enJson).sort();
    const zhKeys = Object.keys(zhJson).sort();

    expect(enKeys.length).toBe(zhKeys.length);
    expect(enKeys).toEqual(zhKeys);
  });

  it("every translation is non-empty and interpolates the same values in both languages", () => {
    for (const key of Object.keys(enJson)) {
      const en = enJson[key as keyof typeof enJson];
      const zh = zhJson[key as keyof typeof zhJson];
      expect(en.trim(), key).not.toBe("");
      expect(zh.trim(), key).not.toBe("");
      expect(placeholders(zh), key).toEqual(placeholders(en));
    }
  });

  it("should initialize and resolve translations dynamically", async () => {
    await initI18n();
    expect(i18n.t("brand.name")).toBe("Sonde");

    await i18n.changeLanguage("en");
    expect(i18n.t("overview.title")).toBe("Telemetry Overview");
    expect(i18n.t("common.save")).toBe("Save Changes");

    await i18n.changeLanguage("zh-CN");
    expect(i18n.t("overview.title")).toBe("遥测数据总览");
    expect(i18n.t("common.save")).toBe("保存修改");
  });

  it("interpolates values into both languages", async () => {
    await i18n.changeLanguage("en");
    expect(i18n.t("explorer.deleteTitle", { count: 3 })).toBe("Delete 3 Records?");

    await i18n.changeLanguage("zh-CN");
    expect(i18n.t("explorer.deleteTitle", { count: 3 })).toBe("删除 3 条记录？");
  });

  it("picks the plural form that matches the count", async () => {
    await i18n.changeLanguage("en");
    expect(i18n.t("devices.pageSummary", { total: 1, count: 1 })).toMatch(/1 device$/);
    expect(i18n.t("devices.pageSummary", { total: 12, count: 12 })).toMatch(/12 devices$/);
    expect(i18n.t("migration.confirmTitle", { count: 1 })).toBe("Import 1 Record?");
    expect(i18n.t("migration.confirmTitle", { count: 5 })).toBe("Import 5 Records?");

    // Chinese has a single plural form, so the same sentence serves every count.
    await i18n.changeLanguage("zh-CN");
    expect(i18n.t("devices.pageSummary", { total: 1, count: 1 })).toBe("共 1 台设备");
    expect(i18n.t("devices.pageSummary", { total: 12, count: 12 })).toBe("共 12 台设备");
  });

  it("formats a numeric count in the interface language without breaking plurals", async () => {
    await i18n.changeLanguage("en");
    expect(i18n.t("clean.deleted", { count: 12345 })).toBe(`Deleted ${new Intl.NumberFormat("en").format(12345)} records.`);
    expect(i18n.t("clean.deleted", { count: 1 })).toBe("Deleted 1 record.");
    expect(i18n.t("devices.logCount", { count: 1800 })).toBe(
      `${new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(1800)} logs`,
    );
    expect(i18n.t("devices.logCount", { count: 1 })).toBe("1 log");

    await i18n.changeLanguage("zh-CN");
    expect(i18n.t("clean.deleted", { count: 12345 })).toBe(`已删除 ${new Intl.NumberFormat("zh-CN").format(12345)} 条记录。`);
  });

  it("keeps the document language in step with the interface language", async () => {
    await i18n.changeLanguage("en");
    expect(document.documentElement.lang).toBe("en");

    await i18n.changeLanguage("zh-CN");
    expect(document.documentElement.lang).toBe("zh-CN");
  });
});
