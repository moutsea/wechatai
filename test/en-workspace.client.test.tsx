import { formatCopy } from "../src/shared/i18n/dashboard";
import { grokSetupPrompt, grokReopenPrompt } from "../src/shared/grok-bot";
import { afterEach, describe, expect, it } from "vitest";
import { clearRegisteredTranslations, registerTranslations } from "../src/shared/i18n";
import enDashboard from "../src/shared/i18n/en/dashboard";
import { localizedHref } from "../src/client/locale";
import { authReturnPath } from "../src/shared/auth";
import {
  getPageSeo,
  localizedDashboardPaths,
  publishedLocalizedPaths,
  renderSitemap,
} from "../src/shared/seo";
import { pluginUpgradeReturnPath, rememberPluginUpgrade } from "../src/client/plugin-upgrade";
import { ledgerNote } from "../src/client/workspace-copy";
import { workspaceCopy } from "../src/shared/i18n/en/copy/workspace";

afterEach(() => {
  clearRegisteredTranslations();
  sessionStorage.clear();
});

describe("English workspace route boundaries", () => {
  it("prerenders every static workspace page while keeping private routes out of public indexes", () => {
    registerTranslations("en", enDashboard);
    expect(enDashboard).toHaveLength(12);
    for (const page of enDashboard) {
      const path = `/en${page.path}`;
      expect(localizedDashboardPaths()).toContain(path);
      expect(getPageSeo(path)).toMatchObject({
        htmlLang: "en",
        indexable: false,
        title: page.title,
      });
      expect(getPageSeo(path).canonical).toBeUndefined();
      expect(publishedLocalizedPaths()).not.toContain(path);
      expect(renderSitemap()).not.toContain(path);
    }
    expect(getPageSeo("/en/app/tasks/task-1?from=list#result")).toMatchObject({
      htmlLang: "en",
      indexable: false,
    });
  });

  it("preserves children and full suffixes, while untranslated tutorials keep their available address", () => {
    registerTranslations("en", enDashboard);
    for (const path of [
      "/app/billing?offer=plus#plans",
      "/app/tasks/task-1?query=a%23b#part#second",
      "/app/missing",
    ]) {
      expect(localizedHref("en", path)).toBe(`/en${path}`);
    }
    expect(localizedHref("en", "/docs/credits#metering")).toBe("/docs/credits#metering");
    expect(localizedHref("ja", "/app/tasks/task-1")).toBe("/ja/app/tasks/task-1");
  });

  it("keeps valid login return intent and rejects normalized escapes", () => {
    for (const path of [
      "/en/app/channels?channel=abc#settings",
      "/en/app/tasks/task-1?source=list#result",
      "/en/app/admin",
      "/en/pricing?interval=year#plans",
      "/app/billing?checkout=cancelled#plans",
    ])
      expect(authReturnPath(path)).toBe(path);
    for (const path of [
      "https://evil.example/en/app",
      "//evil.example/en/app",
      "/\\evil.example/en/app",
      "/en/app/../../login",
      "/en/app/%2e%2e/%2e%2e/api/auth/sign-out",
      "/en/application",
      "/en/app/..%5c..%5clogin",
      "/en/app/../pricing",
      "/en/app/%2e%2e/pricing?interval=year#plans",
      "/en/app/../../app/billing",
    ]) {
      expect(authReturnPath(path), path).toBe("/app");
    }
  });

  it("returns to the localized plugin configuration and supports existing saved upgrade intent", () => {
    rememberPluginUpgrade("fixture@example.test", {
      kind: "wechatai/openclaw",
      action: "edit",
      id: "config 1",
    });
    expect(pluginUpgradeReturnPath("fixture@example.test", "/en/app")).toBe(
      "/en/app/plugins?plugin=wechatai%2Fopenclaw&action=edit&config=config+1",
    );
    expect(pluginUpgradeReturnPath("fixture@example.test")).toBe(
      "/app/plugins?plugin=wechatai%2Fopenclaw&action=edit&config=config+1",
    );
  });

  it("provides English values and retains every interpolation", () => {
    for (const [source, translated] of Object.entries(workspaceCopy)) {
      expect(translated, source).not.toMatch(/\p{Script=Han}/u);
      expect(
        [...translated.matchAll(/(?<!\{)\{(\w+)\}(?!\})/g)].map((match) => match[1]).sort(),
        source,
      ).toEqual(
        source.startsWith("费用说明.")
          ? ["credits"]
          : [...source.matchAll(/(?<!\{)\{(\w+)\}(?!\})/g)].map((match) => match[1]).sort(),
      );
    }
  });
});

it("localizes generated ledger notes without changing amounts or custom notes", () => {
  expect(ledgerNote("en", "实际消耗 0.548 credits")).toBe("Actual usage 0.548 credits");
  expect(ledgerNote("en", "每日赠送；抵扣欠额 2.340 credits")).toBe(
    "Daily credits · Repaid 2.340 credits of debt",
  );
  expect(ledgerNote("en", "管理员自定义中文说明")).toBe("管理员自定义中文说明");
  expect(ledgerNote("en", "通知")).toBe("通知");
  expect(ledgerNote("zh-CN", "每日赠送")).toBe("每日赠送");
});

it("localizes connector instructions while retaining credentials, names and protocol fields", () => {
  const translate = (text: string, values: Record<string, string | number> = {}) =>
    formatCopy(workspaceCopy[text] ?? text, values);
  const prompt = grokSetupPrompt(
    { endpoint: "https://example.test/api/grok/mcp", token: "fixture-token", shortcut: "my-bot" },
    translate,
  );
  expect(prompt).toContain("https://example.test/api/grok/mcp");
  expect(prompt).toContain("Authorization: Bearer fixture-token");
  expect(prompt).toContain("@my-bot");
  expect(prompt).toContain("“微伴”");
  expect(prompt).toContain("“微伴微信任务”");
  expect(prompt).toContain("wechatai_register_webhook");
  expect(prompt.replaceAll("微伴微信任务", "").replaceAll("微伴", "")).not.toMatch(
    /\p{Script=Han}/u,
  );
  expect(
    grokReopenPrompt({ shortcut: "my-bot" }, translate)
      .replaceAll("微伴微信任务", "")
      .replaceAll("微伴", ""),
  ).not.toMatch(/\p{Script=Han}/u);
  expect(grokReopenPrompt({ shortcut: "my-bot" })).toContain(
    "微伴的 Webhook 登记已重新开放，30 分钟内有效",
  );
});

it("restores this account's billing locale and rejects invalid destinations", async () => {
  const { rememberBillingReturn, billingReturnPath, clearBillingReturn } =
    await import("../src/client/billing-return");
  const path = "/en/app/billing?source=plugin#plans";
  rememberBillingReturn("fixture@example.test", path);
  expect(billingReturnPath("other@example.test")).toBeNull();
  expect(billingReturnPath("fixture@example.test")).toBe(path);
  expect(billingReturnPath("fixture@example.test")).toBe(path);
  clearBillingReturn("fixture@example.test");
  expect(billingReturnPath("fixture@example.test")).toBeNull();
  for (const value of [
    "https://evil.test/en/app/billing",
    "/en/app/plugins",
    "/en/app/%2f/billing",
    "/en/app/../login",
  ]) {
    rememberBillingReturn("fixture@example.test", value);
    expect(billingReturnPath("fixture@example.test")).toBeNull();
  }
});

it("formats reminder dates in English while retaining the Beijing time zone", async () => {
  const { beijingTime } = await import("../src/shared/personal-assistant");
  const time = Date.parse("2026-11-28T01:05:00Z");
  expect(beijingTime(time, "en-US")).not.toMatch(/\p{Script=Han}/u);
  expect(beijingTime(time, "en-US")).toContain("9:05");
  expect(beijingTime(time)).toContain("2026年");
});

it("localizes browser network and malformed-response errors", async () => {
  const { workspaceError } = await import("../src/client/workspace-copy");
  for (const error of [new TypeError("Failed to fetch"), new SyntaxError("Unexpected token")])
    expect(workspaceError(error, "en")).toContain("Could not complete the operation");
  for (const error of [
    { code: "too_small", path: ["name"], message: "Too small" },
    { issues: [], message: "Invalid input" },
  ])
    expect(workspaceError(error, "en")).toContain("Check the fields");
});
